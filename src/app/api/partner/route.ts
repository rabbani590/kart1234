import { ok, route } from "@/server/http";
import { formChoices } from "@/server/partners";

// GET /api/partner -> { open, kinds, vehicles, areas }: what the registration form offers to pick from
export const GET = route(async () => ok(formChoices()));
