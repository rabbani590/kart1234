// The receipt of an order by email: by itself when an order is delivered, to customers who gave an
// email address, and when the customer asks for it on the order's page.
import { SITE_URL } from "@/lib/site";
import { emailOn, emailPage, escapeHtml, isEmail, sendEmail } from "./email";
import { getStore, type OrderRecord, type UserRecord } from "./db";
import { ApiError } from "./http";
import { receiptOrder, receiptPdf, receiptRows } from "./receipt";
import type { Lang } from "./store/types";

const DAY = 86400_000;

async function send(o: OrderRecord, to: string, lang: Lang) {
  const total = `₹${receiptRows(o).final.toLocaleString("en-IN")}`;
  const link = `${SITE_URL}/account/orders/${encodeURIComponent(o.id)}`;
  const shop = o.shop?.name;
  const why = "You get this because this address was given for a Pakkinti Basket account. To stop, remove the email under My Account.";
  await sendEmail({
    kind: "receipt",
    to,
    subject: `Your receipt for order #${o.id}`,
    html: emailPage(
      `<p>Thank you for your order${shop ? ` from <b>${escapeHtml(shop)}</b>` : ""}. The receipt for order <b>#${escapeHtml(o.id)}</b> (<b>${total}</b>) is attached.</p>` +
        `<p>మీ ఆర్డర్‌కు ధన్యవాదాలు. ఆర్డర్ <b>#${escapeHtml(o.id)}</b> (<b>${total}</b>) రసీదు ఈ మెయిల్‌కు జత చేశాము.</p>` +
        `<p style="margin:22px 0"><a href="${escapeHtml(link)}" style="background:#0A7A3C;color:#fff;text-decoration:none;font-weight:bold;padding:11px 18px;border-radius:10px">See your order</a></p>` +
        `<p style="font-size:12px;color:#5F7268">${why}</p>`,
    ),
    text: `Thank you for your order${shop ? ` from ${shop}` : ""}. The receipt for order #${o.id} (${total}) is attached.\n\nYour order: ${link}\n\n${why}`,
    file: { name: `Pakkinti-Basket-${o.id}.pdf`, bytes: await receiptPdf(o, lang) },
  });
}

/** After a delivery. Never throws: the order is already done. */
export async function emailDeliveredReceipt(o: OrderRecord) {
  if (!emailOn()) return;
  try {
    const u = await getStore().findUser(o.userId);
    if (!isEmail(u?.email)) return;
    const phones = await getStore().devicesOf(o.userId);
    await send(o, u.email, phones.sort((a, b) => b.updatedAt - a.updatedAt)[0]?.lang ?? "en");
  } catch (e) {
    console.warn(`[email] receipt for #${o.id} not sent:`, (e as Error).message);
  }
}

export const receiptEmailInfo = (user: UserRecord) => ({ on: emailOn(), email: user.email ?? null });

/** The customer asks for it. The address is kept, so the next receipts come by themselves. */
export async function emailReceipt(user: UserRecord, id: string, email: unknown, lang: Lang) {
  const to = typeof email === "string" ? email.trim() : (user.email ?? "");
  if (!isEmail(to)) throw new ApiError(400, "bad_email", "Enter a valid email address.");
  if (!emailOn()) throw new ApiError(501, "email_off", "Emails aren't set up yet.");
  const o = await receiptOrder(user, id);
  const limits = [await getStore().hit(`email-order:${o.id}`, DAY, 3), await getStore().hit(`email-user:${user.id}`, DAY, 10)];
  if (limits.some((l) => !l.ok)) throw new ApiError(429, "too_many", "You asked for this many times today. Please try again tomorrow.");
  await send(o, to, lang);
  if (to !== user.email) await getStore().updateUser(user.id, { email: to });
  return { sent: true, email: to };
}
