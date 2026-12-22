// What stores, restaurants and riders send when they register. Shared by the server and the admin page.
import { kindInfo, type ShopKind } from "@/lib/shops";

export const PAPERS = {
  photo: "Photo of you",
  idProof: "Identity proof",
  licence: "Licence certificate",
  pharmacist: "Pharmacist's certificate",
  drivingLicence: "Driving licence",
  vehicleRc: "Vehicle registration (RC)",
  bankProof: "Bank passbook or cheque",
  logo: "Shop logo",
  shopPhoto: "Photo of the shop",
} as const;
export type PaperKind = keyof typeof PAPERS;
export const isPaper = (k: string): k is PaperKind => Object.hasOwn(PAPERS, k);

/** Shown to customers once the shop is approved. Everything else stays private for good. */
export const PUBLIC_PAPERS: PaperKind[] = ["logo", "shopPhoto"];

type Asked = { kind: PaperKind; required: boolean };

/** Bicycles and slow electric scooters need no driving licence or number plate. */
export const needsLicence = (vehicleType: string | undefined) => vehicleType === "bike" || vehicleType === "scooter";

export function papersFor(role: "store" | "rider", d: { kind?: ShopKind; vehicleType?: string }): Asked[] {
  if (role === "rider") {
    const motor = needsLicence(d.vehicleType);
    return [
      { kind: "photo", required: true },
      { kind: "idProof", required: true },
      ...(motor ? [{ kind: "drivingLicence", required: true } as const, { kind: "vehicleRc", required: false } as const] : []),
      { kind: "bankProof", required: false },
    ];
  }
  return [
    { kind: "idProof", required: true },
    ...(d.kind && kindInfo(d.kind)?.licence ? [{ kind: "licence", required: true } as const] : []),
    ...(d.kind === "medical" ? [{ kind: "pharmacist", required: true } as const] : []),
    { kind: "shopPhoto", required: true },
    { kind: "logo", required: false },
    { kind: "bankProof", required: false },
  ];
}

export const VEHICLES = { bike: "Motorbike", scooter: "Scooter", electric: "Electric (no licence needed)", cycle: "Bicycle" } as const;

export const photoUrl = (id: string) => `/photos/${id}`;
