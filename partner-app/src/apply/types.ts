export type Details = {
  name?: string; homeAreaId?: string; payout?: { upi?: string; holder?: string; account?: string; ifsc?: string };
  kind?: string; shopName?: string; about?: string; address?: string; lat?: number; lng?: number; shopPhone?: string; openHour?: number; closeHour?: number; licence?: string; legalName?: string; pharmacist?: string;
  vehicleType?: string; vehicle?: string; drivingLicence?: string;
};
export type Paper = { kind: string; label: string; required: boolean; sent: boolean; version: string };
export type Application = {
  id: string;
  phone: string;
  role: "store" | "rider";
  status: "draft" | "submitted" | "changes" | "approved" | "rejected";
  message: string;
  details: Details;
  papers: Paper[];
  missing: string[];
  draftDays: number;
};
export type Choices = {
  open: boolean;
  kinds: { id: string; name: string; icon: string; licenceName: string | null }[];
  vehicles: { id: string; name: string; licence: boolean }[];
  areas: { id: string; name: string; mandal: string; nameTe: string; mandalTe: string }[];
};
