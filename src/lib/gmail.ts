import "server-only";

// Minimal Gmail REST client (no googleapis dependency).
// Scope: gmail.modify = read, send, and label the user's mail.

export const GMAIL_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.modify"];
const API = "https://gmail.googleapis.com/gmail/v1/users/me";

function clientId() {
  const v = process.env.GOOGLE_CLIENT_ID;
  if (!v) throw new Error("GOOGLE_CLIENT_ID is not set");
  return v;
}
function clientSecret() {
  const v = process.env.GOOGLE_CLIENT_SECRET;
  if (!v) throw new Error("GOOGLE_CLIENT_SECRET is not set");
  return v;
}

export function authUrl(redirectUri: string, state: string): string {
  const p = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GMAIL_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

export async function exchangeCode(code: string, redirectUri: string) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId(),
      client_secret: clientSecret(),
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`token exchange failed: ${j.error ?? r.status}`);
  return j as { access_token: string; refresh_token?: string; expires_in: number };
}

export async function accessTokenFrom(refreshToken: string): Promise<string> {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId(),
      client_secret: clientSecret(),
      grant_type: "refresh_token",
    }),
  });
  const j = await r.json();
  if (!r.ok) {
    const err = new Error(`refresh failed: ${j.error ?? r.status}`) as Error & { revoked?: boolean };
    err.revoked = j.error === "invalid_grant";
    throw err;
  }
  return j.access_token as string;
}

async function gmail<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`gmail ${path.split("?")[0]} ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return (await r.json()) as T;
}

export async function profile(token: string) {
  return gmail<{ emailAddress: string; historyId: string }>(token, "/profile");
}

export async function listRecent(token: string, query: string, max = 25): Promise<string[]> {
  const j = await gmail<{ messages?: { id: string }[] }>(
    token,
    `/messages?maxResults=${max}&q=${encodeURIComponent(query)}`,
  );
  return (j.messages ?? []).map((m) => m.id);
}

// ---- Message parsing --------------------------------------------------------

type Part = {
  mimeType: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string; attachmentId?: string; size?: number };
  parts?: Part[];
};

export interface Attachment {
  filename: string;
  mimeType: string;
  attachmentId: string;
  size: number;
}

export interface ParsedMessage {
  id: string;
  threadId: string;
  from: string;
  fromAddress: string;
  to: string;
  subject: string;
  date: string;
  messageIdHeader: string;
  references: string;
  text: string;
  links: string[];
  attachments: Attachment[];
  labelIds: string[];
}

const b64 = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");

function stripHtml(h: string): string {
  return h
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

export async function getMessage(token: string, id: string): Promise<ParsedMessage> {
  const m = await gmail<{ id: string; threadId: string; labelIds?: string[]; payload: Part }>(
    token,
    `/messages/${id}?format=full`,
  );
  const headers = m.payload.headers ?? [];
  const h = (n: string) => headers.find((x) => x.name.toLowerCase() === n.toLowerCase())?.value ?? "";
  let plain = "";
  let html = "";
  const attachments: Attachment[] = [];
  const walk = (p: Part) => {
    if (p.filename && p.body?.attachmentId) {
      attachments.push({ filename: p.filename, mimeType: p.mimeType, attachmentId: p.body.attachmentId, size: p.body.size ?? 0 });
    } else if (p.mimeType === "text/plain" && p.body?.data) plain += b64(p.body.data).toString("utf8");
    else if (p.mimeType === "text/html" && p.body?.data) html += b64(p.body.data).toString("utf8");
    p.parts?.forEach(walk);
  };
  walk(m.payload);
  const text = plain || stripHtml(html);
  const links = [...new Set([...(html + " " + plain).matchAll(/https?:\/\/[^\s"'<>)]+/g)].map((x) => x[0]))].slice(0, 40);
  const from = h("From");
  return {
    id: m.id,
    threadId: m.threadId,
    from,
    fromAddress: (from.match(/<([^>]+)>/)?.[1] ?? from).trim().toLowerCase(),
    to: h("To"),
    subject: h("Subject"),
    date: h("Date"),
    messageIdHeader: h("Message-ID") || h("Message-Id"),
    references: h("References"),
    text,
    links,
    attachments,
    labelIds: m.labelIds ?? [],
  };
}

export async function getAttachment(token: string, messageId: string, attachmentId: string): Promise<Buffer> {
  const j = await gmail<{ data: string }>(token, `/messages/${messageId}/attachments/${attachmentId}`);
  return b64(j.data);
}

// ---- Sending ----------------------------------------------------------------

export interface OutgoingFile {
  filename: string;
  content: Buffer;
  mimeType?: string;
}

function encodeHeader(v: string) {
  // RFC 2047 for non-ASCII subjects
  return /[^\x20-\x7e]/.test(v) ? `=?UTF-8?B?${Buffer.from(v).toString("base64")}?=` : v;
}

/** Reply inside the original thread, optionally with attachments. */
export async function sendReply(
  token: string,
  original: Pick<ParsedMessage, "threadId" | "fromAddress" | "subject" | "messageIdHeader" | "references">,
  body: string,
  files: OutgoingFile[] = [],
  from?: string,
) {
  const subject = /^re:/i.test(original.subject) ? original.subject : `Re: ${original.subject}`;
  const boundary = `b_${Math.random().toString(36).slice(2)}`;
  const lines = [
    ...(from ? [`From: ${from}`] : []),
    `To: ${original.fromAddress}`,
    `Subject: ${encodeHeader(subject)}`,
    ...(original.messageIdHeader ? [`In-Reply-To: ${original.messageIdHeader}`] : []),
    ...(original.messageIdHeader
      ? [`References: ${[original.references, original.messageIdHeader].filter(Boolean).join(" ")}`]
      : []),
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(body, "utf8").toString("base64").replace(/.{76}/g, "$&\r\n"),
  ];
  for (const f of files) {
    lines.push(
      `--${boundary}`,
      `Content-Type: ${f.mimeType ?? "application/pdf"}; name="${f.filename}"`,
      `Content-Disposition: attachment; filename="${f.filename}"`,
      "Content-Transfer-Encoding: base64",
      "",
      f.content.toString("base64").replace(/.{76}/g, "$&\r\n"),
    );
  }
  lines.push(`--${boundary}--`, "");
  const raw = Buffer.from(lines.join("\r\n")).toString("base64url");
  return gmail<{ id: string; threadId: string }>(token, "/messages/send", {
    method: "POST",
    body: JSON.stringify({ raw, threadId: original.threadId }),
  });
}
