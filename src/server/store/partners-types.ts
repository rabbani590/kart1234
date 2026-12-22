// People and shops asking to join (registrations), and stored photos.
import type { ShopKind } from "@/lib/shops";
import type { PaperKind } from "@/lib/partners";

export type PartnerRole = "store" | "rider";
/** draft: still filling it in. changes: the admin asked for something to be corrected. */
export type ApplicationStatus = "draft" | "submitted" | "changes" | "approved" | "rejected";

export type PayoutDetails = { upi?: string; holder?: string; account?: string; ifsc?: string };

export type ApplicationDetails = {
  name?: string; // the person
  // stores and restaurants
  kind?: ShopKind;
  shopName?: string;
  about?: string;
  address?: string;
  homeAreaId?: string;
  lat?: number;
  lng?: number;
  shopPhone?: string;
  openHour?: number;
  closeHour?: number;
  licence?: string;
  legalName?: string;
  pharmacist?: string;
  // riders
  vehicleType?: "bike" | "scooter" | "electric" | "cycle";
  vehicle?: string; // number plate
  drivingLicence?: string;
  // both
  payout?: PayoutDetails;
};

export type ApplicationRecord = {
  id: string;
  phone: string; // 10 digits, one registration per number
  phoneChecked: boolean; // false: the login code was shown on screen (demo codes), so the number is not proven
  role: PartnerRole;
  status: ApplicationStatus;
  details: ApplicationDetails;
  papers: Partial<Record<PaperKind, string>>; // file ids
  passHash: string; // the password (store) or PIN (rider) they chose; becomes their login when approved
  passVersion: number;
  consentAt?: number;
  submittedAt?: number;
  message?: string; // from the admin: what to correct, or why not
  decidingUntil?: number; // an approval is running, so a second click waits
  resultId?: string; // the store (ST04) or rider (RD07) that was created
  log: { at: number; by: string; what: string }[];
  createdAt: number;
  updatedAt: number;
};

/**
 * A stored photo. Private files (identity papers, licences, bank proof) are only sent to their
 * owner and the admin; public ones (logos, item pictures) have a link anyone can open.
 */
export type FileMeta = { id: string; owner: string; public: boolean; type: string; size: number; at: number };
export type StoredFile = FileMeta & { data: Buffer };

export interface PartnersStore {
  /** False when this phone number already has a registration. */
  addApplication(a: ApplicationRecord): Promise<boolean>;
  application(id: string): Promise<ApplicationRecord | null>;
  applicationByPhone(phone: string): Promise<ApplicationRecord | null>;
  /** Newest first. */
  applications(q: { status?: ApplicationStatus; limit: number }): Promise<ApplicationRecord[]>;
  applicationCounts(): Promise<Partial<Record<ApplicationStatus, number>>>;
  /** Read-change-save of one registration, safe against two requests at once. */
  changeApplication(id: string, fn: (a: ApplicationRecord) => ApplicationRecord): Promise<ApplicationRecord | null>;
  /** Removes registrations with all their files. */
  deleteApplications(ids: string[]): Promise<void>;
  staleDrafts(before: number): Promise<string[]>;

  /** False when the owner already has `maxFiles`, or all files together would pass `maxTotal` bytes. */
  addFile(f: StoredFile, limit: { maxFiles: number; maxTotal: number }): Promise<"ok" | "too_many" | "full">;
  file(id: string): Promise<StoredFile | null>;
  fileMeta(id: string): Promise<FileMeta | null>;
  filesOf(owner: string): Promise<FileMeta[]>;
  /** Moves files to a new owner and makes them public or private. */
  moveFiles(ids: string[], to: { owner: string; public: boolean }): Promise<void>;
  deleteFiles(ids: string[]): Promise<void>;
}
