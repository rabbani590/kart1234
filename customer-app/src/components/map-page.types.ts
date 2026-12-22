import type { GeoPoint } from "@/lib/types";

/** What the map page answers. */
export type MapMessage = { listening?: true; ready?: true; failed?: true; pick?: GeoPoint; tooFar?: true };
export type MapPageProps = {
  data: object; // sent to the page at the start and after every change
  height: number;
  pan?: boolean; // one finger moves the map instead of the screen
  onMessage?: (m: MapMessage) => void;
};
