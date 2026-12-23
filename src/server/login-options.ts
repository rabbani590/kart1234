import { emailOn } from "./email";
import { googleLoginOn } from "./google";
import { identityLoginOn } from "./identities";

/** Which ways to log in are on, besides a code to the phone number. */
export const loginOptions = () => ({ google: googleLoginOn(), email: emailOn() && identityLoginOn(), password: identityLoginOn() });
