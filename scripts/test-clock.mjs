// For tests only: moves the server's clock on by the milliseconds written in the file TEST_CLOCK.
// NODE_OPTIONS="--import ./scripts/test-clock.mjs" TEST_CLOCK=/tmp/clock npm start
import { readFileSync } from "node:fs";

const file = process.env.TEST_CLOCK;
const real = Date.now;
const RealDate = Date;
const moved = () => {
  try {
    return real() + (Number(readFileSync(file, "utf8")) || 0);
  } catch {
    return real();
  }
};
if (file) {
  globalThis.Date = new Proxy(RealDate, { construct: (D, args, target) => Reflect.construct(D, args.length ? args : [moved()], target === globalThis.Date ? D : target) });
  RealDate.now = moved;
}
