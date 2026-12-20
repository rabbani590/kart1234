"use client";

// Temporary login check for checkout. The login thread will replace this with the real
// session hook; until then every visitor counts as signed in so checkout can be tested.
export function useIsLoggedIn(): boolean {
  return true;
}
