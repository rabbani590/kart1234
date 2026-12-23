// Emails to customers, through Brevo (free: 300 a day). Without BREVO_API_KEY no email is sent and
// nothing else changes. To change company, replace the fetch in sendEmail.
import { SUPPORT_EMAIL } from "@/lib/data/help";
import { ApiError } from "./http";
import { getStore } from "./db";
import { noteProblem } from "./problems";

const API = () => (process.env.BREVO_API_URL || "https://api.brevo.com").replace(/\/+$/, "");
const key = () => process.env.BREVO_API_KEY?.trim() || "";
const from = () => process.env.EMAIL_FROM?.trim() || "noreply@pakkintibasket.in";
const replyTo = () => process.env.EMAIL_REPLY_TO?.trim() || SUPPORT_EMAIL;

export const emailOn = () => !!key();

/** One plain address: no lists, names or quotes. */
export const isEmail = (v: unknown): v is string => typeof v === "string" && v.length <= 120 && /^[^\s@<>()[\]\\,;:"]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(v);

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Each kind has its own part of the day's emails, so many receipts can't stop login codes.
const SHARE = { receipt: 2 / 3, code: 1 / 3 };
const dailyLimit = () => Number(process.env.EMAIL_DAILY_LIMIT) || 300;

export type Email = {
  kind: keyof typeof SHARE;
  to: string;
  subject: string;
  html: string;
  text: string;
  file?: { name: string; bytes: Buffer };
};

const failed = () => new ApiError(502, "email_failed", "Could not send the email. Please try again later.");

/** Throws when the email was not accepted. Reasons go to the admin's problem list, never the address. */
export async function sendEmail(m: Email): Promise<void> {
  if (!emailOn()) throw new ApiError(501, "email_off", "Emails aren't set up yet.");
  if (!(await getStore().hit(`email-day:${m.kind}`, 86400_000, Math.floor(dailyLimit() * SHARE[m.kind]))).ok) {
    await noteProblem("server", "Email", `Today's limit for ${m.kind} emails is used up`);
    throw failed();
  }
  let res: Response;
  try {
    res = await fetch(`${API()}/v3/smtp/email`, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json", "api-key": key() },
      body: JSON.stringify({
        sender: { name: "Pakkinti Basket", email: from() },
        replyTo: { name: "Pakkinti Basket", email: replyTo() },
        to: [{ email: m.to }],
        subject: m.subject,
        htmlContent: m.html,
        textContent: m.text,
        tags: [m.kind],
        ...(m.file ? { attachment: [{ name: m.file.name, content: m.file.bytes.toString("base64") }] } : {}),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
  } catch (e) {
    await noteProblem("server", "Email", `No answer from Brevo: ${(e as Error).name}`);
    throw failed();
  }
  if (res.ok) return;
  const data = (await res.json().catch(() => null)) as { code?: string; message?: string } | null;
  await noteProblem("server", "Email", `Brevo said no: ${res.status} ${data?.code ?? ""} ${data?.message ?? ""}`);
  throw failed();
}

/** The shared look of every email. `body` is HTML that is already safe. */
export const emailPage = (body: string) =>
  `<!doctype html><html><body style="margin:0;background:#F4F8F5;padding:24px 12px;font-family:Arial,'Noto Sans Telugu',sans-serif;color:#14241B">` +
  `<div style="max-width:480px;margin:auto;background:#fff;border:1px solid #C9D6CE;border-radius:14px;padding:24px;font-size:15px;line-height:1.5">` +
  `<div style="font-size:20px;font-weight:bold;color:#0A7A3C;margin-bottom:14px">Pakkinti Basket</div>${body}</div></body></html>`;
