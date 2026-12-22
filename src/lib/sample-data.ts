// Test copies of the site show sample products, prices, coupons, orders, farmers, ratings, market rates and riders, so
// no screen is empty. The live site must not: it shows only what real people entered.
// next.config.ts works out which one this is (set SAMPLE_DATA=on or off to choose yourself).
export const SAMPLE_DATA = process.env.NEXT_PUBLIC_SAMPLE_DATA === "on";
