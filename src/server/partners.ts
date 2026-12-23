// Stores, restaurants and riders register themselves in the Partner app; the admin checks
// their papers and approves, asks for a correction, or says no.
//
// Who can see a registration: the person who made it, and the admin. The phone number is
// checked with a login code, and they choose a password (riders: a 6-digit PIN). Opening the
// registration again needs that password. A code alone is enough only when codes really go to
// the phone by SMS: while they are shown on screen (demo codes) anyone could ask for one.
//
// After approval the same password or PIN opens the store or rider side of the app.
import { randomBytes } from "node:crypto";
import { isPaper, needsLicence, PAPERS, papersFor, PUBLIC_PAPERS, VEHICLES, type PaperKind } from "@/lib/partners";
import { serviceAreas } from "@/lib/data/serviceability";
import { te } from "@/lib/i18n/te";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { kindInfo, LICENCE_NAME, SHOP_KINDS } from "@/lib/shops";
import { areaById } from "./catalog";
import { sign, verify } from "./crypto";
import { getStore } from "./db";
import { ApiError, int, str } from "./http";
import { guardLogin } from "./login-guard";
import { otpDemoMode } from "./sms";
import { isValidPhone, verifyOtp } from "./otp";
import { giveToShop, savePhoto } from "./photos";
import { riderByPhone, riderFromApplication } from "./riders";
import { hashPassword, passwordMatches, shopFields, storeByOwnerPhone, storeFromApplication } from "./stores";
import type { ApplicationDetails, ApplicationRecord, PartnerRole, PayoutDetails } from "./store/partners-types";

type ApplicantToken = { kind: "applicant"; sub: string; v: number; iat: number; exp: number };
const DAYS = 30;
const DAY_MS = 86400_000;
export const DRAFT_DAYS = 14; // a form that was never sent is deleted, with its photos
const MAX_FILES = 12;
const DECIDING_MS = 30_000;

/** Identity papers may only be collected where the admin page has its own password, not the public demo one. */
export const registrationOpen = () => SAMPLE_DATA || !!process.env.ADMIN_PASSWORD;

function mustBeOpen() {
  if (!registrationOpen()) throw new ApiError(503, "registration_closed", "Registration is not open yet. Please call Pakkinti Basket.");
}

const canEdit = (a: ApplicationRecord) => a.status === "draft" || a.status === "changes";

// ---------- Start and log in ----------

function parseSecret(role: PartnerRole, v: unknown) {
  const s = typeof v === "string" ? v : "";
  if (role === "rider" ? !/^\d{6}$/.test(s) : s.length < 6 || s.length > 100) {
    throw new ApiError(400, "weak_password", role === "rider" ? "Choose a PIN with 6 digits." : "The password must have at least 6 characters.");
  }
  return s;
}

function login(a: ApplicationRecord) {
  const now = Date.now();
  const token = sign({ kind: "applicant", sub: a.id, v: a.passVersion, iat: now, exp: now + DAYS * DAY_MS } satisfies ApplicantToken);
  return { token, expiresIn: DAYS * 86400, application: applicantView(a) };
}

/** POST /api/partner/register: the phone number with its login code, the role, and a password they choose. */
export async function register(body: Record<string, unknown>) {
  mustBeOpen();
  if (body.role !== "store" && body.role !== "rider") throw new ApiError(400, "bad_field", "role must be store or rider.");
  const role = body.role;
  const passHash = hashPassword(parseSecret(role, body.password));
  const phone = await verifyOtp(body.phone, body.otp, body.otpToken);
  await getStore().deleteApplications(await getStore().staleDrafts(Date.now() - DRAFT_DAYS * DAY_MS));
  if (role === "store" ? await storeByOwnerPhone(phone) : await riderByPhone(phone)) {
    throw new ApiError(409, "already_partner", role === "store" ? "This number already has a store login. Go back and log in." : "This number already belongs to a rider. Go back and log in.");
  }
  const now = Date.now();
  const a: ApplicationRecord = {
    id: `AP_${randomBytes(9).toString("base64url")}`,
    phone,
    phoneChecked: !otpDemoMode(),
    role,
    status: "draft",
    details: {},
    papers: {},
    passHash,
    passVersion: 1,
    log: [],
    createdAt: now,
    updatedAt: now,
  };
  if (await getStore().addApplication(a)) return login(a);

  const old = await getStore().applicationByPhone(phone);
  if (!old || old.status === "approved" || otpDemoMode() || old.role !== role) {
    throw new ApiError(409, "already_started", old?.role === role || !old ? "This number already has a registration. Open it with your password." : "This number already registered for the other role. Open it with your password.");
  }
  // The SMS proves the phone is theirs: this is how a forgotten password is replaced.
  const next = await getStore().changeApplication(old.id, (x) => ({ ...x, passHash, passVersion: x.passVersion + 1, phoneChecked: true, updatedAt: now }));
  return login(next!);
}

export async function applicantLogin(req: Request, phone: unknown, password: unknown) {
  const p = typeof phone === "string" ? phone.replace(/\D/g, "").slice(-10) : "";
  const a = isValidPhone(p) ? await getStore().applicationByPhone(p) : null;
  await guardLogin(req, "applicant", p, () => (a?.passHash && passwordMatches(String(password ?? ""), a.passHash) ? true : null), "Wrong phone number or password.");
  return login(a!);
}

export async function requireApplicant(req: Request): Promise<ApplicationRecord> {
  const h = req.headers.get("authorization");
  const t = verify<ApplicantToken>(h?.startsWith("Bearer ") ? h.slice(7).trim() : null);
  const a = t?.kind === "applicant" && t.exp > Date.now() ? await getStore().application(t.sub) : null;
  if (!a || a.passVersion !== t!.v) throw new ApiError(401, "unauthorized", "Please open your registration again.");
  return a;
}

// ---------- Filling it in ----------

const TEXT: Partial<Record<keyof ApplicationDetails, number>> = { name: 60, shopName: 80, about: 300, address: 300, licence: 80, legalName: 120, pharmacist: 120, vehicle: 20, drivingLicence: 20 };
const COMMON = ["name", "homeAreaId", "payout"];
const FIELDS: Record<PartnerRole, string[]> = {
  store: [...COMMON, "kind", "shopName", "about", "address", "lat", "lng", "shopPhone", "openHour", "closeHour", "licence", "legalName", "pharmacist"],
  rider: [...COMMON, "vehicleType", "vehicle", "drivingLicence"],
};

export function payoutFields(v: unknown): PayoutDetails {
  if (!v || typeof v !== "object") throw new ApiError(400, "bad_field", "payout must have upi, or holder, account and ifsc.");
  const b = v as Record<string, unknown>;
  const p: PayoutDetails = {
    upi: str(b.upi, "UPI ID", { max: 80, required: false }),
    holder: str(b.holder, "Name on the account", { max: 80, required: false }),
    account: str(b.account, "Account number", { max: 24, required: false }).replace(/\s/g, ""),
    ifsc: str(b.ifsc, "IFSC", { max: 15, required: false }).toUpperCase().replace(/\s/g, ""),
  };
  return Object.fromEntries(Object.entries(p).filter(([, x]) => x));
}

/** Saves what was typed so far. Only the shape is checked here; submit() checks that it is complete. */
function detailFields(role: PartnerRole, body: Record<string, unknown>): ApplicationDetails {
  const extra = Object.keys(body).filter((k) => !FIELDS[role].includes(k));
  if (extra.length) throw new ApiError(400, "bad_field", `Unknown fields: ${extra.join(", ")}.`);
  const d: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body)) {
    const max = TEXT[k as keyof ApplicationDetails];
    if (max) d[k] = str(v, k, { max, required: false });
    else if (k === "payout") d[k] = payoutFields(v);
    else if (k === "openHour" || k === "closeHour") d[k] = int(v, k, 0, 23);
    else if (k === "homeAreaId") {
      if (!areaById(String(v))) throw new ApiError(400, "unknown_area", "Pick your town or village from the list.");
      d[k] = String(v);
    } else if (k === "kind") {
      if (!kindInfo(String(v))) throw new ApiError(400, "bad_kind", "Pick what kind of shop this is.");
      d[k] = v;
    } else if (k === "vehicleType") {
      if (!Object.hasOwn(VEHICLES, String(v))) throw new ApiError(400, "bad_field", "Pick what you ride.");
      d[k] = v;
    } else if (k === "shopPhone") {
      const p = str(v, k, { max: 20, required: false }).replace(/\D/g, "").slice(-10);
      if (p && p.length !== 10) throw new ApiError(400, "bad_phone", "The shop phone must have 10 digits.");
      d[k] = p;
    } else {
      if (typeof v !== "number" || !(Math.abs(v) <= (k === "lat" ? 90 : 180))) throw new ApiError(400, "bad_location", "Send lat and lng as numbers.");
      d[k] = v;
    }
  }
  return d;
}

async function changeMine(id: string, fn: (a: ApplicationRecord) => ApplicationRecord) {
  const a = await getStore().changeApplication(id, (cur) => {
    if (!canEdit(cur)) throw new ApiError(409, "already_sent", "Your registration was already sent, so it can't be changed now.");
    return { ...fn(cur), updatedAt: Date.now() };
  });
  if (!a) throw new ApiError(404, "not_found", "Registration not found.");
  return a;
}

export async function saveDetails(a: ApplicationRecord, body: Record<string, unknown>) {
  const d = detailFields(a.role, body);
  return applicantView(await changeMine(a.id, (x) => ({ ...x, details: { ...x.details, ...d } })));
}

function paperKind(v: unknown): PaperKind {
  if (typeof v !== "string" || !isPaper(v)) throw new ApiError(400, "bad_field", `kind must be one of: ${Object.keys(PAPERS).join(", ")}.`);
  return v;
}

export async function addPaper(a: ApplicationRecord, kindSent: unknown, data: unknown) {
  mustBeOpen();
  const kind = paperKind(kindSent);
  if (!canEdit(a)) throw new ApiError(409, "already_sent", "Your registration was already sent, so it can't be changed now.");
  const file = await savePhoto(a.id, data, { public: false, maxFiles: MAX_FILES });
  let old: string | undefined;
  try {
    const next = await changeMine(a.id, (x) => {
      old = x.papers[kind];
      return { ...x, papers: { ...x.papers, [kind]: file } };
    });
    if (old) await getStore().deleteFiles([old]);
    return applicantView(next);
  } catch (e) {
    await getStore().deleteFiles([file]);
    throw e;
  }
}

export async function removePaper(a: ApplicationRecord, kindSent: unknown) {
  const kind = paperKind(kindSent);
  let old: string | undefined;
  const next = await changeMine(a.id, (x) => {
    old = x.papers[kind];
    const papers = { ...x.papers };
    delete papers[kind];
    return { ...x, papers };
  });
  if (old) await getStore().deleteFiles([old]);
  return applicantView(next);
}

/** A private paper, for its owner or the admin only: every caller has checked who is asking. */
export async function paperFile(a: ApplicationRecord, kindSent: unknown) {
  const id = a.papers[paperKind(kindSent)];
  const f = id ? await getStore().file(id) : null;
  if (!f) throw new ApiError(404, "not_found", "This photo is not here.");
  return f;
}

/** What is still missing, in the words of the form. Empty when it can be sent. */
export function missingOf(a: ApplicationRecord): string[] {
  const d = a.details;
  const p = d.payout ?? {};
  const motor = needsLicence(d.vehicleType);
  const licence = d.kind ? kindInfo(d.kind)?.licence : null;
  const fields: [boolean, string][] =
    a.role === "rider"
      ? [
          [!d.name, "Your name"],
          [!d.homeAreaId, "Your town or village"],
          [!d.vehicleType, "What you ride"],
          [motor && !d.vehicle, "Bike number"],
          [motor && !d.drivingLicence, "Driving licence number"],
          [!p.upi && !(p.holder && p.account && p.ifsc), "UPI ID or bank account"],
        ]
      : [
          [!d.kind, "Type of shop"],
          [!d.shopName, "Shop name"],
          [!d.name, "Your name"],
          [!d.homeAreaId, "Your town or village"],
          [!d.address, "Shop address"],
          [!d.shopPhone, "Shop phone"],
          [d.openHour === undefined || d.closeHour === undefined, "Opening hours"],
          [!!licence && !d.licence, licence ? LICENCE_NAME[licence] : ""],
          [d.kind === "medical" && !d.pharmacist, "Pharmacist's name and registration number"],
        ];
  return [...fields.filter(([no]) => no).map(([, label]) => label), ...papersFor(a.role, d).filter((x) => x.required && !a.papers[x.kind]).map((x) => PAPERS[x.kind])];
}

function checkFormats(a: ApplicationRecord) {
  const { payout: p, ...d } = a.details;
  if (a.role === "store") shopFields(d.kind!, { homeAreaId: d.homeAreaId, licence: d.licence }, false);
  checkPayout(p);
}

/** UPI and bank details that can really be paid to. Blank is fine. */
export function checkPayout(p: PayoutDetails | undefined) {
  if (p?.upi && !/^[\w.-]{2,}@[a-zA-Z][\w.-]*$/.test(p.upi)) throw new ApiError(400, "bad_upi", "The UPI ID doesn't look right. It is like name@bank.");
  if (p?.account && !/^\d{6,18}$/.test(p.account)) throw new ApiError(400, "bad_account", "The account number must have only digits.");
  if (p?.ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(p.ifsc)) throw new ApiError(400, "bad_ifsc", "The IFSC doesn't look right. It has 11 letters and digits, like SBIN0001234.");
  if (p && (p.account || p.ifsc || p.holder) && !(p.account && p.ifsc && p.holder)) throw new ApiError(400, "bad_account", "For a bank account, fill in the name, account number and IFSC.");
}

export async function submit(a: ApplicationRecord, consent: unknown) {
  mustBeOpen();
  if (consent !== true) throw new ApiError(400, "consent_needed", "Please tick the box to agree first.");
  let unused: string[] = [];
  const next = await changeMine(a.id, (x) => {
    const missing = missingOf(x);
    if (missing.length) throw new ApiError(400, "incomplete", `Still needed: ${missing.join(", ")}.`, { missing });
    checkFormats(x);
    // Photos for another shop type or vehicle picked earlier: don't keep what isn't needed.
    const asked = papersFor(x.role, x.details).map((p) => p.kind);
    const extra = (Object.keys(x.papers) as PaperKind[]).filter((k) => !asked.includes(k));
    unused = extra.map((k) => x.papers[k]!);
    const papers = Object.fromEntries(Object.entries(x.papers).filter(([k]) => !extra.includes(k as PaperKind)));
    const now = Date.now();
    return { ...x, papers, status: "submitted", consentAt: now, submittedAt: now, message: undefined, log: [...x.log, { at: now, by: "applicant", what: "Sent" }] };
  });
  await getStore().deleteFiles(unused);
  return applicantView(next);
}

/** They changed their mind: the form and every photo are deleted. */
export async function withdraw(a: ApplicationRecord) {
  if (a.status === "approved") throw new ApiError(409, "already_approved", "You are already approved. Ask Pakkinti Basket to close your login.");
  await getStore().deleteApplications([a.id]);
}

export function applicantView(a: ApplicationRecord) {
  return {
    id: a.id,
    phone: a.phone,
    role: a.role,
    status: a.status,
    message: a.message ?? "",
    details: a.details,
    papers: papersFor(a.role, a.details).map((p) => ({ ...p, label: PAPERS[p.kind], sent: !!a.papers[p.kind], version: a.papers[p.kind]?.slice(0, 6) ?? "" })),
    missing: missingOf(a),
    submittedAt: a.submittedAt ?? null,
    draftDays: DRAFT_DAYS,
  };
}

/** What the form offers to pick from. */
export const formChoices = () => ({
  open: registrationOpen(),
  kinds: SHOP_KINDS.map(({ id, name, icon, licence }) => ({ id, name, icon, licenceName: licence ? LICENCE_NAME[licence] : null })),
  vehicles: Object.entries(VEHICLES).map(([id, name]) => ({ id, name, licence: needsLicence(id) })),
  areas: serviceAreas.map((x) => ({ id: x.id, name: x.name, mandal: x.city, nameTe: te[x.name] ?? x.name, mandalTe: te[x.city] ?? x.city })),
});

// ---------- Admin ----------

export function adminApplication(a: ApplicationRecord) {
  return {
    ...applicantView(a),
    phoneChecked: a.phoneChecked,
    areaName: areaById(a.details.homeAreaId ?? "")?.name ?? "",
    resultId: a.resultId ?? null,
    consentAt: a.consentAt ?? null,
    log: a.log,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}

/** Forms that were not sent yet are only counted: their papers are not the admin's to see. */
export async function listApplications(status: string | null) {
  const s = (["submitted", "changes", "approved", "rejected"] as const).find((x) => x === (status || "submitted"));
  if (!s) throw new ApiError(400, "bad_field", "status must be submitted, changes, approved or rejected.");
  const [list, counts] = await Promise.all([getStore().applications({ status: s, limit: 200 }), getStore().applicationCounts()]);
  return { applications: list.map(adminApplication), counts: { draft: 0, submitted: 0, changes: 0, approved: 0, rejected: 0, ...counts } };
}

export async function applicationForAdmin(id: string) {
  const a = await getStore().application(id);
  // "changes" was sent once already, so the admin has seen it.
  if (!a || a.status === "draft") throw new ApiError(404, "not_found", "Registration not found.");
  return a;
}

async function changeSent(id: string, fn: (a: ApplicationRecord) => ApplicationRecord) {
  await applicationForAdmin(id);
  const a = await getStore().changeApplication(id, (x) => ({ ...fn(x), updatedAt: Date.now() }));
  if (!a) throw new ApiError(404, "not_found", "Registration not found.");
  return a;
}

/** Ask for a correction, or say no. The reason is shown to the person. */
export async function answerApplication(id: string, action: "changes" | "reject", message: unknown, by: string) {
  const text = str(message, "message", { max: 500 });
  const a = await changeSent(id, (x) => {
    if (x.status !== "submitted" && !(x.status === "rejected" && action === "changes")) throw new ApiError(409, "already_answered", "This registration was already answered.");
    if ((x.decidingUntil ?? 0) > Date.now()) throw new ApiError(409, "busy", "This registration is being approved right now.");
    const now = Date.now();
    return { ...x, status: action === "changes" ? "changes" : "rejected", message: text, log: [...x.log, { at: now, by, what: action === "changes" ? `Asked to correct: ${text}` : `Rejected: ${text}` }] };
  });
  return adminApplication(a);
}

/** Creates the store or rider with the login the person chose, and puts the shop's photos on its page. */
export async function approveApplication(id: string, body: Record<string, unknown>, by: string) {
  // One approval at a time, so a double click can't make two riders.
  const a = await changeSent(id, (x) => {
    if (x.status !== "submitted") throw new ApiError(409, "already_answered", "This registration was already answered.");
    if ((x.decidingUntil ?? 0) > Date.now()) throw new ApiError(409, "busy", "This registration is being approved right now.");
    return { ...x, decidingUntil: Date.now() + DECIDING_MS };
  });
  try {
    const d = a.details;
    let resultId: string;
    if (a.role === "store") {
      const pics = PUBLIC_PAPERS.flatMap((k) => a.papers[k] ?? []);
      const made = await storeFromApplication(
        {
          name: d.shopName,
          kind: d.kind,
          address: d.address,
          phone: d.shopPhone,
          homeAreaId: d.homeAreaId,
          areaIds: body.areaIds ?? [d.homeAreaId],
          licence: d.licence,
          legalName: d.legalName ?? "",
          pharmacist: d.pharmacist ?? "",
          openHour: d.openHour,
          closeHour: d.closeHour,
          ...(d.lat !== undefined && d.lng !== undefined ? { lat: d.lat, lng: d.lng } : {}),
          checked: body.checked === true,
          owner: { name: d.name, phone: a.phone },
        },
        { applicationId: a.id, passHash: a.passHash, about: d.about, logo: a.papers.logo, photo: a.papers.shopPhoto },
      );
      await giveToShop(made.id, pics);
      resultId = made.id;
    } else {
      const vehicle = needsLicence(d.vehicleType) ? d.vehicle : VEHICLES[d.vehicleType!].replace(/ \(.*/, "");
      resultId = (await riderFromApplication({ name: d.name, phone: a.phone, vehicle, storeId: body.storeId }, { applicationId: a.id, pinHash: a.passHash })).id;
    }
    const done = await changeSent(id, (x) => {
      const papers = { ...x.papers };
      if (x.role === "store") for (const k of PUBLIC_PAPERS) delete papers[k]; // they belong to the shop now
      // The password lives on in the store or rider login only, so there is one place to change it.
      return { ...x, papers, status: "approved", passHash: "", decidingUntil: undefined, resultId, message: undefined, log: [...x.log, { at: Date.now(), by, what: `Approved as ${resultId}` }] };
    });
    return adminApplication(done);
  } catch (e) {
    await getStore().changeApplication(id, (x) => ({ ...x, decidingUntil: undefined }));
    throw e;
  }
}

/** The form, papers and bank details are gone for good. An approved store or rider keeps working. */
export async function deleteApplication(id: string) {
  await applicationForAdmin(id);
  await getStore().deleteApplications([id]);
}

/** Where a rider or shop wants to be paid, as they filled it in when registering. For the admin and themselves only. */
export async function payoutOf(role: PartnerRole, applicationId: string | undefined): Promise<PayoutDetails | null> {
  const a = applicationId ? await getStore().application(applicationId) : null;
  return a?.role === role ? (a.details.payout ?? null) : null;
}
