const IST = 5.5 * 3_600_000;

/** First moment of this month, India time. */
export function startOfMonthIST(now: number) {
  const d = new Date(now + IST);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - IST;
}
