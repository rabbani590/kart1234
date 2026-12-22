// Who is logged in on this phone: a rider or the store. One app, two logins.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiFail, request } from "./api";
import { secret } from "./storage";

export const SESSION_KEY = "kart-partner-session"; // also read by the location task
export type Session = {
  role: "rider" | "store";
  token: string;
  name: string;
  /** Set for stores other than the main one: the Pakkinti Basket admin runs prices, products, khata and hours for them. */
  branch?: boolean;
  mustChangePassword?: boolean; // the admin gave a temporary password
};
type StoreLogin = { token: string; owner: { name: string; phone: string }; store?: { id: string; name: string }; mustChangePassword?: boolean };

type Ctx = {
  session: Session | null | undefined; // undefined while loading
  notice: string; // why the person was logged out
  loginRider: (riderId: string, pin: string) => Promise<void>;
  loginStore: (phone: string, password: string) => Promise<void>;
  changePassword: (current: string, next: string) => Promise<void>;
  logout: () => Promise<void>;
  /** A call with this login. Logs out when the server no longer accepts it. */
  call: <T>(method: string, path: string, body?: unknown) => Promise<T>;
};
const SessionContext = createContext<Ctx | null>(null);
export const useSession = () => useContext(SessionContext)!;

const fromStore = (r: StoreLogin): Session => ({ role: "store", token: r.token, name: r.store?.name || r.owner.name, branch: !!r.store && r.store.id !== "main", mustChangePassword: r.mustChangePassword });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    secret
      .get(SESSION_KEY)
      .then((s) => setSession(s ? (JSON.parse(s) as Session) : null))
      .catch(() => setSession(null));
  }, []);

  const save = useCallback(async (s: Session | null) => {
    if (s) await secret.set(SESSION_KEY, JSON.stringify(s));
    else await secret.remove(SESSION_KEY);
    setSession(s);
  }, []);

  const token = session?.token;
  const role = session?.role;
  const call = useCallback(
    async <T,>(method: string, path: string, body?: unknown) => {
      try {
        return await request<T>(method, path, body, token);
      } catch (e) {
        if (e instanceof ApiFail && e.status === 401 && token) {
          setNotice("Please log in again.");
          await save(null);
        }
        throw e;
      }
    },
    [token, save],
  );

  const value = useMemo<Ctx>(
    () => ({
      session,
      notice,
      call,
      loginRider: async (riderId, pin) => {
        const r = await request<{ token: string; rider: { name: string } }>("POST", "/api/rider/login", { riderId, pin });
        setNotice("");
        await save({ role: "rider", token: r.token, name: r.rider.name });
      },
      loginStore: async (phone, password) => {
        const r = await request<StoreLogin>("POST", "/api/owner/login", { phone, password });
        setNotice("");
        await save(fromStore(r));
      },
      changePassword: async (current, next) => {
        // Not through call(): a wrong current password must not log the person out.
        await save({ ...fromStore(await request<StoreLogin>("POST", "/api/owner/password", { current, next }, token)), mustChangePassword: false });
      },
      logout: async () => {
        // Goes offline on the server too. Without internet the phone still forgets the login.
        await request("POST", role === "rider" ? "/api/rider/logout" : "/api/owner/logout", {}, token).catch(() => {});
        setNotice("");
        await save(null);
      },
    }),
    [session, notice, call, save, token, role],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
