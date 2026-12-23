// Who is logged in on this phone: a rider, the store, or someone whose registration is not approved yet.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { forgetPhone } from "./alerts";
import { ApiFail, request } from "./api";
import { secret } from "./storage";

export const SESSION_KEY = "kart-partner-session"; // also read by the location task
export type Session = {
  role: "rider" | "store" | "applicant";
  token: string;
  name: string;
  /** Set for the other Pakkinti Basket stores: they have their own stock, prices and extra products. The admin runs khata and hours for them. */
  branch?: boolean;
  /** Set for a local shop (restaurant, medical...): it has its own items, prices and hours. */
  kind?: string;
  mustChangePassword?: boolean; // the admin gave a temporary password
};
type StoreLogin = { token: string; owner: { name: string; phone: string }; store?: { id: string; name: string; kind?: string | null }; mustChangePassword?: boolean };

type Ctx = {
  session: Session | null | undefined; // undefined while loading
  notice: string; // why the person was logged out
  loginRider: (riderId: string, pin: string) => Promise<void>;
  loginStore: (phone: string, password: string) => Promise<void>;
  /** Registration: `body` is the role, phone, code and the password they chose. */
  startApplication: (body: object) => Promise<void>;
  openApplication: (phone: string, password: string) => Promise<void>;
  changePassword: (current: string, next: string) => Promise<void>;
  logout: () => Promise<void>;
  /** A call with this login. Logs out when the server no longer accepts it. */
  call: <T>(method: string, path: string, body?: unknown) => Promise<T>;
};
const SessionContext = createContext<Ctx | null>(null);
export const useSession = () => useContext(SessionContext)!;

const storeOf = (s: StoreLogin["store"]) => ({ kind: s?.kind || undefined, branch: !!s && s.id !== "main" && !s.kind });
/** Khata, and closing every store at once, belong to the main store only. */
export const isMainStore = (s: Session) => !s.branch && !s.kind;
const fromStore = (r: StoreLogin): Session => ({ role: "store", token: r.token, name: r.store?.name || r.owner.name, ...storeOf(r.store), mustChangePassword: r.mustChangePassword });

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
          forgetPhone();
          await save(null);
        }
        throw e;
      }
    },
    [token, save],
  );

  // Logins saved by an older version of the app don't know the shop's kind, and the admin can rename the shop.
  useEffect(() => {
    if (role !== "store" || !token) return;
    let stale = false;
    request<Omit<StoreLogin, "token" | "owner"> & { owner: StoreLogin["owner"] | null }>("GET", "/api/owner/me", undefined, token)
      .then(async (r) => {
        if (stale || !r.owner || !r.store) return;
        const next = fromStore({ ...r, owner: r.owner, token });
        await secret.set(SESSION_KEY, JSON.stringify(next));
        if (!stale) setSession(next);
      })
      .catch(() => {}); // no internet: carry on with what is saved
    return () => void (stale = true);
  }, [role, token]);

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
      startApplication: async (body) => {
        const r = await request<{ token: string }>("POST", "/api/partner/register", body);
        setNotice("");
        await save({ role: "applicant", token: r.token, name: "" });
      },
      openApplication: async (phone, password) => {
        const r = await request<{ token: string }>("POST", "/api/partner/login", { phone, password });
        setNotice("");
        await save({ role: "applicant", token: r.token, name: "" });
      },
      changePassword: async (current, next) => {
        // Not through call(): a wrong current password must not log the person out.
        await save({ ...fromStore(await request<StoreLogin>("POST", "/api/owner/password", { current, next }, token)), mustChangePassword: false });
      },
      logout: async () => {
        // Goes offline on the server too, and stops the alerts. Without internet the phone still forgets the login.
        const deviceToken = forgetPhone() ?? undefined;
        if (role !== "applicant") await request("POST", role === "rider" ? "/api/rider/logout" : "/api/owner/logout", { deviceToken }, token).catch(() => {});
        setNotice("");
        await save(null);
      },
    }),
    [session, notice, call, save, token, role],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
