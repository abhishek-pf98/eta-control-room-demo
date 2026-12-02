import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { extractText } from "unpdf";
import { decrypt } from "../crypto";
import { accessTokenFrom, getMessage, listRecent, type ParsedMessage } from "../gmail";
import { gmailInbox, type Inbox } from "./inbox";
import { parseState } from "../models";
import { scoreListing, type BuyBox } from "../match";
import { todayISO } from "../format";
import {
  classify,
  draftReply,
  extractCim,
  isAutomatedSender,
  ndaReplyText,
  parseAlert,
  pofReplyText,
  type BuyerProfile,
  type Classification,
} from "./ai";
import { signNda } from "./nda";

type Admin = SupabaseClient;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export interface Connection {
  user_id: string;
  google_email: string;
  refresh_token_enc: string;
}

const MAX_PER_TICK = 6;
const safeName = (s: string) => s.replace(/[^\w .()-]+/g, "").trim().slice(0, 80) || "document";

async function log(admin: Admin, userId: string, a: Row) {
  await admin.from("actions").insert({ user_id: userId, status: "done", ...a });
}

async function findInquiry(admin: Admin, userId: string, m: ParsedMessage, c: Classification): Promise<Row | null> {
  const byThread = await admin.from("inquiries").select("*").eq("user_id", userId).eq("gmail_thread_id", m.threadId).limit(1);
  if (byThread.data?.[0]) return byThread.data[0];
  const byBroker = await admin
    .from("inquiries")
    .select("*")
    .eq("user_id", userId)
    .eq("broker_email", m.fromAddress)
    .order("created_at", { ascending: false })
    .limit(1);
  if (byBroker.data?.[0]) return byBroker.data[0];
  if (c.business_name) {
    const byName = await admin
      .from("inquiries")
      .select("*")
      .eq("user_id", userId)
      .ilike("name", `%${c.business_name.slice(0, 40).replace(/[%_]/g, "")}%`)
      .limit(1);
    if (byName.data?.[0]) return byName.data[0];
  }
  return null;
}

async function upsertInquiry(admin: Admin, userId: string, m: ParsedMessage, c: Classification, patch: Row): Promise<Row> {
  const existing = await findInquiry(admin, userId, m, c);
  const base = {
    gmail_thread_id: m.threadId,
    broker_email: m.fromAddress,
    broker: c.broker_name,
    updated_at: new Date().toISOString(),
    ...patch,
  };
  if (existing) {
    const { data } = await admin.from("inquiries").update(base).eq("id", existing.id).select().single();
    return data ?? existing;
  }
  const { data } = await admin
    .from("inquiries")
    .insert({ user_id: userId, name: c.business_name || m.subject.replace(/^(re|fw|fwd):\s*/i, "").slice(0, 120), ...base })
    .select()
    .single();
  return data!;
}

export async function handle(
  admin: Admin,
  inbox: Inbox,
  conn: Pick<Connection, "user_id">,
  p: Row,
  box: BuyBox,
  m: ParsedMessage,
  c: Classification,
  emailId: string,
) {
  const uid = conn.user_id;
  const on = p.agent_enabled === true;
  const profile = p as BuyerProfile;
  const needsYou = (summary: string, detail?: Row) =>
    log(admin, uid, { kind: "needs_you", status: "needs_you", summary, detail, thread_id: m.threadId, email_id: emailId });
  const label = c.business_name || m.subject;

  switch (c.category) {
    case "nda": {
      const pdfs = m.attachments.filter((a) => /pdf/i.test(a.mimeType) || /\.pdf$/i.test(a.filename));
      const nda = pdfs.find((a) => /nda|confiden|non.?disclos|agreement/i.test(a.filename)) ?? pdfs[0];
      if (!nda) {
        return needsYou(
          c.esign_link ? `Broker sent an e-sign link for the NDA (${label}). Open it to sign.` : `NDA mentioned for ${label}, but no PDF was attached.`,
          { link: c.esign_link, from: m.fromAddress },
        );
      }
      if (!on || !p.auto_nda) return needsYou(`NDA received for ${label}. Auto-signing is off.`, { from: m.fromAddress });
      if (!p.legal_name) return needsYou(`NDA received for ${label}. Add your legal name in Settings so it can be signed.`);
      const buf = await inbox.attachment(m, nda.attachmentId);
      const res = await signNda(buf, {
        legalName: p.legal_name,
        title: p.title,
        company: p.company,
        address: p.address,
        email: p.contact_email,
        phone: p.phone,
      });
      if (!res.ok || !res.pdf) return needsYou(`Couldn't sign the NDA for ${label}: ${res.reason}`, { from: m.fromAddress });
      const path = `${uid}/${todayISO()}-${safeName(label)}-signed.pdf`;
      await admin.storage.from("ndas").upload(path, res.pdf, { contentType: "application/pdf", upsert: true });
      await inbox.reply(m, ndaReplyText(profile, c.broker_name, c.business_name), [
        { filename: `Signed NDA - ${safeName(label)}.pdf`, content: res.pdf },
      ]);
      const inq = await upsertInquiry(admin, uid, m, c, { stage: "NDA signed", date_nda_signed: todayISO() });
      return log(admin, uid, {
        kind: "nda_signed",
        summary: `Signed the NDA for ${label} and sent it back to ${c.broker_name || m.fromAddress}`,
        detail: { method: res.method, filled: res.filled, inquiry_id: inq.id },
        thread_id: m.threadId,
        email_id: emailId,
        file_path: `ndas/${path}`,
      });
    }

    case "pof_request": {
      if (!on || !p.auto_pof) return needsYou(`${c.broker_name || m.fromAddress} asked for proof of funds (${label}). Auto-send is off.`);
      if (!p.pof_path) return needsYou(`${c.broker_name || m.fromAddress} asked for proof of funds. Upload one in Settings.`);
      const { data: file, error } = await admin.storage.from("pof").download(p.pof_path);
      if (error || !file) return needsYou("Couldn't read your proof-of-funds file. Re-upload it in Settings.");
      const content = Buffer.from(await file.arrayBuffer());
      await inbox.reply(m, pofReplyText(profile, c.broker_name), [
        { filename: `Proof of Funds - ${safeName(p.legal_name || p.full_name || "Buyer")}.pdf`, content },
      ]);
      return log(admin, uid, {
        kind: "pof_sent",
        summary: `Sent proof of funds to ${c.broker_name || m.fromAddress}${c.business_name ? ` (${c.business_name})` : ""}`,
        thread_id: m.threadId,
        email_id: emailId,
      });
    }

    case "cim": {
      const pdfs = m.attachments
        .filter((a) => /pdf/i.test(a.mimeType) || /\.pdf$/i.test(a.filename))
        .sort((a, b) => b.size - a.size);
      const today = todayISO();
      if (!pdfs.length) {
        const inq = await upsertInquiry(admin, uid, m, c, { stage: "CIM received", date_cim_received: today });
        const { data: deal } = await admin
          .from("deals")
          .insert({ user_id: uid, inquiry_id: inq.id, name: label, cim_link: c.data_room_link, broker_email: m.fromAddress, broker: c.broker_name, gmail_thread_id: m.threadId })
          .select()
          .single();
        await admin.from("inquiries").update({ deal_id: deal?.id }).eq("id", inq.id);
        return needsYou(`CIM for ${label} is behind a link or data room. Open it to review.`, { link: c.data_room_link });
      }
      const buf = await inbox.attachment(m, pdfs[0].attachmentId);
      const path = `${uid}/${today}-${safeName(label)}.pdf`;
      await admin.storage.from("cims").upload(path, buf, { contentType: "application/pdf", upsert: true });
      let text = "";
      try {
        const { text: t } = await extractText(new Uint8Array(buf), { mergePages: true });
        text = Array.isArray(t) ? t.join("\n") : t;
      } catch {}
      const f = text.trim().length > 200 ? await extractCim(text, label) : null;
      const isTtm = /ttm|trailing/i.test(f?.earnings_year ?? "");
      const score = f
        ? scoreListing({ title: f.name ?? label, description: f.description, industry: f.industry, state: parseState(f.location), asking: f.asking, cash_flow: f.earnings, revenue: f.revenue }, box)
        : null;
      const inq = await upsertInquiry(admin, uid, m, c, { stage: "CIM received", date_cim_received: today });
      const { data: deal } = await admin
        .from("deals")
        .insert({
          user_id: uid,
          inquiry_id: inq.id,
          name: f?.name || label,
          location: f?.location,
          state: parseState(f?.location ?? null),
          industry: f?.industry,
          asking: f?.asking,
          revenue_2025: f?.revenue,
          earnings_2025: isTtm ? null : f?.earnings,
          ttm_earnings: isTtm ? f?.earnings : null,
          earnings_type: f?.earnings_type,
          description: f?.description,
          ai_summary: f?.summary ?? (text ? null : "This CIM is a scanned image; numbers couldn't be read automatically."),
          ai_red_flags: f?.red_flags ?? null,
          buy_box_score: score?.score ?? null,
          buy_box_reason: score?.reason ?? null,
          cim_path: `cims/${path}`,
          broker: c.broker_name,
          broker_email: m.fromAddress,
          gmail_thread_id: m.threadId,
          date_received: today,
        })
        .select()
        .single();
      await admin.from("inquiries").update({ deal_id: deal?.id }).eq("id", inq.id);
      return log(admin, uid, {
        kind: "cim_saved",
        summary: `Saved the CIM for ${f?.name || label} and added it to your pipeline${score ? ` (match ${score.score})` : ""}`,
        thread_id: m.threadId,
        email_id: emailId,
        deal_id: deal?.id,
        file_path: `cims/${path}`,
      });
    }

    case "listing_alert": {
      const items = await parseAlert(m);
      if (!items.length) return;
      const rows = items.map((l) => {
        const s = scoreListing({ ...l, state: parseState(l.location) }, box);
        return {
          user_id: uid,
          source: "alert_email",
          url: l.url,
          title: l.title,
          location: l.location,
          state: parseState(l.location),
          asking: l.asking,
          cash_flow: l.cash_flow,
          revenue: l.revenue,
          description: l.description,
          score: s.score,
          score_reason: s.reason,
          status: s.excluded ? "skipped" : "new",
        };
      });
      const withUrl = rows.filter((r) => r.url);
      const noUrl = rows.filter((r) => !r.url);
      if (withUrl.length) await admin.from("listings").upsert(withUrl, { onConflict: "user_id,url", ignoreDuplicates: true });
      if (noUrl.length) await admin.from("listings").insert(noUrl);
      return log(admin, uid, { kind: "listing_added", summary: `Added ${rows.length} listings from "${m.subject.slice(0, 60)}"`, email_id: emailId });
    }

    case "broker_other": {
      if (isAutomatedSender(m.fromAddress)) return;
      if (!on || !p.auto_reply) return needsYou(`${c.broker_name || m.fromAddress} wrote about ${label}. Auto-reply is off.`, { snippet: m.text.slice(0, 300) });
      const body = await draftReply(m, profile, c.broker_name);
      await inbox.reply(m, body);
      return log(admin, uid, {
        kind: "reply_sent",
        summary: `Replied to ${c.broker_name || m.fromAddress} about ${label}`,
        detail: { reply: body, question: m.text.slice(0, 500) },
        thread_id: m.threadId,
        email_id: emailId,
      });
    }
  }
}

/** One pass over one user's inbox. Returns how many emails were processed. */
export async function runForUser(admin: Admin, conn: Connection): Promise<number> {
  const uid = conn.user_id;
  let token: string;
  try {
    token = await accessTokenFrom(decrypt(conn.refresh_token_enc));
  } catch (e) {
    const revoked = (e as { revoked?: boolean }).revoked;
    await admin
      .from("gmail_connections")
      .update({ status: revoked ? "revoked" : "error", status_detail: revoked ? "Access was revoked; reconnect Gmail." : "Token refresh failed" })
      .eq("user_id", uid);
    return 0;
  }
  const [{ data: p }, { data: bb }] = await Promise.all([
    admin.from("profiles").select("*").eq("id", uid).single(),
    admin.from("buy_boxes").select("*").eq("user_id", uid).single(),
  ]);
  if (!p) return 0;
  const box = (bb ?? { industries: [], states: [], exclude_keywords: [] }) as BuyBox;

  const ids = await listRecent(token, "in:inbox newer_than:3d -from:me", 30);
  if (!ids.length) {
    await admin.from("gmail_connections").update({ last_checked_at: new Date().toISOString(), status: "active", status_detail: null }).eq("user_id", uid);
    return 0;
  }
  const { data: seen } = await admin.from("emails").select("gmail_message_id").eq("user_id", uid).in("gmail_message_id", ids);
  const seenSet = new Set((seen ?? []).map((s) => s.gmail_message_id));
  const fresh = ids.filter((id) => !seenSet.has(id)).reverse().slice(0, MAX_PER_TICK); // oldest first

  let n = 0;
  for (const id of fresh) {
    let emailId: string | undefined;
    try {
      const m = await getMessage(token, id);
      if (m.fromAddress === conn.google_email.toLowerCase()) continue;
      const c = await classify(m);
      const { data: e } = await admin
        .from("emails")
        .insert({
          user_id: uid,
          gmail_message_id: m.id,
          thread_id: m.threadId,
          from_addr: m.fromAddress,
          subject: m.subject.slice(0, 300),
          snippet: m.text.slice(0, 200),
          received_at: m.date ? new Date(m.date).toISOString() : null,
          category: c.category,
        })
        .select("id")
        .single();
      emailId = e?.id;
      if (c.category !== "ignore") await handle(admin, gmailInbox(token), conn, p, box, m, c, emailId!);
      if (emailId) await admin.from("emails").update({ handled: true }).eq("id", emailId);
      n++;
    } catch (err) {
      const msg = String((err as Error).message ?? err);
      if (/429|rate.?limit|too many requests/i.test(msg) && !emailId) break; // retry next tick
      await log(admin, uid, {
        kind: "error",
        status: "failed",
        summary: "The agent hit an error on one email; it will not retry automatically.",
        detail: { message: String((err as Error).message).slice(0, 300) },
        email_id: emailId,
      });
      if (!emailId) {
        // Record it so we don't loop on the same failing message.
        await admin.from("emails").insert({ user_id: uid, gmail_message_id: id, category: "error", handled: true });
      }
    }
  }
  await admin
    .from("gmail_connections")
    .update({ last_checked_at: new Date().toISOString(), status: "active", status_detail: null })
    .eq("user_id", uid);
  return n;
}
