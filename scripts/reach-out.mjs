// "Reach out" browser job. Runs on GitHub Actions (free on public repos).
// Pulls queued listings from the app, fills the broker contact form, reports back.
// IMPORTANT: Actions logs are public. Never print names, emails, phones or messages.
import { chromium } from "playwright";

const APP = process.env.APP_URL;
const SECRET = process.env.JOB_SECRET;
const DRY_RUN = process.env.DRY_RUN === "1";
if (!APP || !SECRET) {
  console.log("APP_URL / JOB_SECRET not set; nothing to do.");
  process.exit(0);
}
const api = (method, body) =>
  fetch(`${APP}/api/jobs/outreach`, {
    method,
    headers: { "x-job-secret": SECRET, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function contactBizBuySell(page, job) {
  await page.goto(job.url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(3000);
  if (/access denied|request blocked|captcha/i.test(await page.content())) return { ok: false, note: "Blocked by the website" };

  let variant = null;
  if (await page.locator("#txtName").isVisible().catch(() => false)) variant = "sidebar";
  else if (await page.locator("#hlOpenContactModal").isVisible().catch(() => false)) {
    await page.locator("#hlOpenContactModal").click();
    await sleep(2500);
    variant = "modal";
  }
  if (!variant) return { ok: false, note: "No contact form on the listing (it may be sold or removed)" };

  const s = variant === "modal" ? "Modal" : "";
  await page.fill(`#txtName${s}`, job.name);
  await page.fill(`#txtEmail${s}`, job.email);
  await page.fill(`#txtPhone${s}`, job.phone);
  await page.fill(`#txtMessage${s}`, job.message);
  const fin = page.locator(`#financingFranchise${s}`);
  if ((await fin.count()) && (await fin.isChecked().catch(() => false))) await fin.uncheck();

  if (DRY_RUN) return { ok: false, note: "Dry run: form filled, not sent", dry: true };

  if (variant === "modal") await page.locator("#hlContactSellerModal").click();
  else await page.locator("form").filter({ has: page.locator("#txtName") }).locator("button, input[type=submit], a.btn").filter({ hasText: /contact|send|request/i }).first().click();

  await sleep(5000);
  const confirmed = /ContactConfirmation/i.test(page.url()) || /inquiry has been sent|thank you for your inquiry/i.test(await page.content());
  return confirmed ? { ok: true, note: "Inquiry sent on BizBuySell" } : { ok: false, note: "Form submitted but no confirmation page" };
}

const res = await api("GET");
if (!res.ok) {
  console.log(`Queue request failed: ${res.status}`);
  process.exit(0);
}
const { jobs } = await res.json();
console.log(`Jobs: ${jobs.length}${DRY_RUN ? " (dry run)" : ""}`);
if (!jobs.length) process.exit(0);

const browser = await chromium.launch();
const context = await browser.newContext({
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  viewport: { width: 1366, height: 900 },
  locale: "en-US",
});
for (const job of jobs) {
  const page = await context.newPage();
  let result;
  try {
    const host = new URL(job.url).hostname;
    result = /bizbuysell\.com$/i.test(host)
      ? await contactBizBuySell(page, job)
      : { ok: false, note: "Only BizBuySell listings can be contacted automatically for now" };
  } catch {
    result = { ok: false, note: "Browser error" };
  }
  console.log(`listing ${job.id.slice(0, 8)}: ${result.ok ? "sent" : "not sent"} (${result.note})`);
  if (!result.dry) await api("POST", { id: job.id, ok: result.ok, note: result.note });
  await page.close();
  await sleep(30000 + Math.random() * 30000); // pace like a person
}
await browser.close();
