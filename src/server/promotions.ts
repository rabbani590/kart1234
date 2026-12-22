// What the admin promotes: a row of featured products on the home page, and the referral
// reward. Nothing is on until the admin chooses it. Saved as the "promotions" document.
import { diff, logChange } from "./changes";
import { catalog } from "./catalog";
import { getStore } from "./db";
import { ApiError, int, str } from "./http";
import { otpDemoMode } from "./sms";

export type ReferralRules = { on: boolean; referrerReward: number; friendReward: number; minOrder: number };
export type Promotions = { featured: { title: string; titleTe: string; ids: number[] }; referral: ReferralRules };

const DOC = "promotions";
const OFF: Promotions = { featured: { title: "", titleTe: "", ids: [] }, referral: { on: false, referrerReward: 0, friendReward: 0, minOrder: 0 } };
const MAX_FEATURED = 20;
const MAX_REWARD = 500;

const filled = (p: Partial<Promotions> | null): Promotions => ({ featured: { ...OFF.featured, ...p?.featured }, referral: { ...OFF.referral, ...p?.referral } });

const g = globalThis as unknown as { __kartPromotions?: { at: number; p: Promotions } };

export async function promotions(): Promise<Promotions> {
  const c = g.__kartPromotions;
  if (c && Date.now() - c.at < 5000) return c.p; // other server copies follow within 5 s
  const p = filled(await getStore().getDoc<Promotions>(DOC));
  g.__kartPromotions = { at: Date.now(), p };
  return p;
}

/** For the shop and the apps: only products still sold, in the admin's order. */
export async function publicPromotions() {
  const [p, { byId }] = await Promise.all([promotions(), catalog()]);
  const { on, referrerReward, friendReward, minOrder } = p.referral;
  return {
    featured: { title: p.featured.title || "Featured products", titleTe: p.featured.titleTe || null, productIds: p.featured.ids.filter((id) => byId.has(id)) },
    referral: on ? { referrerReward, friendReward, minOrder } : null,
  };
}

/** `codesShown`: login codes appear on the screen, so anyone can make new accounts for the reward. */
export const adminPromotions = async () => ({ ...(await promotions()), codesShown: otpDemoMode() });

export async function savePromotions(body: Record<string, unknown>) {
  const { byId } = await catalog();
  const obj = (v: unknown, field: string) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new ApiError(400, "bad_field", `${field} must be an object.`);
    return v as Record<string, unknown>;
  };
  const f = body.featured === undefined ? null : obj(body.featured, "featured");
  const r = body.referral === undefined ? null : obj(body.referral, "referral");
  const { before, after } = await getStore().updateDoc<Promotions, { before: Promotions; after: Promotions }>(DOC, (cur) => {
    const old = filled(cur);
    const next = structuredClone(old);
    if (f) {
      if (f.title !== undefined) next.featured.title = str(f.title, "title", { max: 40, required: false });
      if (f.titleTe !== undefined) next.featured.titleTe = str(f.titleTe, "titleTe", { max: 40, required: false });
      if (f.ids !== undefined) {
        if (!Array.isArray(f.ids) || f.ids.some((id) => !Number.isInteger(id))) throw new ApiError(400, "bad_field", "ids must be a list of product ids.");
        const ids = [...new Set(f.ids as number[])];
        if (ids.length > MAX_FEATURED) throw new ApiError(400, "too_many", `You can feature up to ${MAX_FEATURED} products.`);
        // One already on the row may have been removed from the shop meanwhile: it just drops off.
        const gone = ids.filter((id) => !byId.has(id));
        if (gone.some((id) => !old.featured.ids.includes(id))) throw new ApiError(400, "unknown_product", "One of these products is no longer sold.", { productIds: gone });
        next.featured.ids = ids.filter((id) => byId.has(id));
      }
    }
    if (r) {
      const x = next.referral;
      if (r.referrerReward !== undefined) x.referrerReward = int(r.referrerReward, "referrerReward", 0, MAX_REWARD);
      if (r.friendReward !== undefined) x.friendReward = int(r.friendReward, "friendReward", 0, MAX_REWARD);
      if (r.minOrder !== undefined) x.minOrder = int(r.minOrder, "minOrder", 0, 10_000);
      if (r.on !== undefined) {
        if (typeof r.on !== "boolean") throw new ApiError(400, "bad_field", "on must be true or false.");
        x.on = r.on;
      }
      if (x.on && !x.referrerReward && !x.friendReward) throw new ApiError(400, "no_reward", "Set a reward before turning referrals on.");
    }
    return { value: next, result: { before: old, after: next } };
  });
  g.__kartPromotions = { at: Date.now(), p: after };
  const names = (p: Promotions) => ({ title: p.featured.title, titleTe: p.featured.titleTe, products: p.featured.ids.map((id) => byId.get(id)?.name ?? `#${id}`) });
  await logChange([
    { kind: "promotion", what: "Featured products", fields: diff(names(before), names(after), ["title", "titleTe", "products"]) },
    { kind: "promotion", what: "Refer a friend", fields: diff(before.referral, after.referral, ["on", "referrerReward", "friendReward", "minOrder"]) },
  ]);
  return adminPromotions();
}
