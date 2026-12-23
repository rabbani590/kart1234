// Who is logged in, and their addresses.
import { create } from "zustand";
import { forgetPhone } from "./alerts";
import { api, hasToken, setToken, whenLoggedOut } from "./api";
import { useDiet } from "./diet";
import { loadToken, saveToken } from "./storage";
import type { Address, User } from "./types";

type Session = {
  ready: boolean; // the saved login was looked up
  loggedIn: boolean;
  user: User | null;
  addresses: Address[];
  unread: number;
  start: () => Promise<void>;
  login: (token: string, user: User) => Promise<void>;
  /** expired: the server ended the login itself. */
  logout: (expired?: boolean) => Promise<void>;
  refresh: () => Promise<void>;
  refreshUnread: () => Promise<void>;
};

const OUT = { loggedIn: false, user: null, addresses: [], unread: 0 };

export const useSession = create<Session>()((set, get) => ({
  ready: false,
  ...OUT,
  start: async () => {
    const token = await loadToken();
    setToken(token);
    set({ ready: true, loggedIn: !!token });
    if (token) await Promise.all([get().refresh(), get().refreshUnread()]);
  },
  login: async (token, user) => {
    setToken(token);
    set({ ...OUT, loggedIn: true, user });
    await saveToken(token);
    await Promise.all([get().refresh(), get().refreshUnread()]);
  },
  logout: async (expired) => {
    const phone = forgetPhone(); // no more alerts on this phone
    if (phone && !expired) void api(`/api/me/devices?token=${encodeURIComponent(phone)}`, { method: "DELETE" });
    setToken(null);
    if (!expired) useDiet.getState().clear(); // food needs are private
    set(OUT);
    await saveToken(null);
  },
  refresh: async () => {
    if (!hasToken()) return;
    const r = await api<{ user: User; addresses: Address[] }>("/api/me");
    if (r.ok && hasToken()) set({ user: r.data.user, addresses: r.data.addresses });
  },
  refreshUnread: async () => {
    if (!hasToken()) return;
    const r = await api<{ unread: number }>("/api/me/notifications?limit=1");
    if (r.ok && hasToken()) set({ unread: r.data.unread });
  },
}));

whenLoggedOut(() => void useSession.getState().logout(true));

export const defaultAddress = (list: Address[]) => list.find((a) => a.isDefault) ?? list[0];
