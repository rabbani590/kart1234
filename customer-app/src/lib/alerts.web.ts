// The browser version has no alerts when it is closed. See alerts.ts.
export type AlertState = "on" | "ask" | "blocked" | "none";
export type AlertData = Record<string, string | undefined>;
export const alertState = async (): Promise<AlertState> => "none";
export const askForAlerts = alertState;
export const phoneAddress = async (): Promise<string | null> => null;
export const forgetPhone = (): string | null => null;
export function useAlerts(_onTap: (d: AlertData) => void, _onArrive?: () => void) {}
