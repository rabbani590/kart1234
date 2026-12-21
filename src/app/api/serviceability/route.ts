import type { NextRequest } from "next/server";
import { checkCoordinates, checkPincode } from "@/lib/api";
import { ApiError, ok, route } from "@/server/http";

// GET /api/serviceability?pincode=521165   or   ?lat=16.36&lng=80.84
export const GET = route(async (req: NextRequest) => {
  const s = req.nextUrl.searchParams;
  const pincode = s.get("pincode");
  if (pincode) {
    if (!/^\d{6}$/.test(pincode)) throw new ApiError(400, "bad_pincode", "pincode must be 6 digits.");
    return ok(await checkPincode(pincode));
  }
  const lat = Number(s.get("lat"));
  const lng = Number(s.get("lng"));
  if (!s.get("lat") || !s.get("lng") || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new ApiError(400, "missing_field", "Send pincode, or lat and lng.");
  }
  return ok(await checkCoordinates(lat, lng));
});
