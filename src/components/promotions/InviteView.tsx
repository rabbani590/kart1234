"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CopyCode } from "@/components/account/CopyCode";
import { Loading, PrimaryButton } from "@/components/account/ui";
import { accountFetch } from "@/lib/account-fetch";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { usePromotions } from "@/lib/promotions";
import { useUser } from "@/lib/store/user";

type Mine = {
  on: boolean;
  code: string | null;
  link: string | null;
  referrerReward?: number;
  friendReward?: number;
  minOrder?: number;
  friends: { joinedAt: number; rewardedAt: number | null; reward: number }[];
  earned: number;
  joined: { rewardedAt: number | null; reward: number; minOrder: number } | null;
  canJoin: boolean;
};

const box = "rounded-3xl border border-kart-line bg-white p-5";

export function InviteView() {
  const t = useT();
  const given = (useSearchParams().get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  const { data: promo, failed } = usePromotions();
  const phone = useUser((s) => s.user?.phone);
  const setLoginOpen = useUser((s) => s.setLoginOpen);
  const [loaded, setLoaded] = useState<{ phone: string; mine: Mine } | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!phone) return;
    const r = await accountFetch<Mine>("/api/me/referral");
    if (r.ok) setLoaded({ phone, mine: r.data });
    setError(r.ok ? "" : r.error);
  }, [phone]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  if (!phone) {
    if (!promo) return failed ? <p role="alert" className={box}>{t("Couldn't load this. Please try again.")}</p> : <Loading />;
    const offer = promo.referral;
    if (!offer) return <NoOffer />;
    return (
      <div className={`${box} text-center`}>
        <p className="text-5xl" aria-hidden>🎁</p>
        <p className="mt-2 text-lg font-extrabold">
          {given && offer.friendReward ? t("Your friend invited you. Get {amount} in your wallet!", { amount: rupee(offer.friendReward) }) : t("Invite friends and earn rewards")}
        </p>
        {given && <First minOrder={offer.minOrder} />}
        <PrimaryButton type="button" className="mt-4" onClick={() => setLoginOpen(true)}>{t("Log in or sign up")}</PrimaryButton>
      </div>
    );
  }
  if (error) return <p role="alert" className={box}>{t(error)}</p>;
  if (loaded?.phone !== phone) return <Loading />;
  const m = loaded.mine;
  if (!m.on && !m.friends.length && !m.joined) return <NoOffer />;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {m.joined && (
        <div className={`${box} bg-kart-mint`} role="status">
          <p className="font-bold text-kart-green-deep">
            {!m.joined.reward
              ? t("You joined with a friend's code.")
              : m.joined.rewardedAt
                ? t("Your welcome reward of {amount} is in your wallet.", { amount: rupee(m.joined.reward) })
                : t("You get {amount} in your wallet when your first order is delivered.", { amount: rupee(m.joined.reward) })}
          </p>
          {!m.joined.rewardedAt && <First minOrder={m.joined.minOrder} />}
        </div>
      )}
      {m.canJoin && <JoinForm key={given} given={given} reward={m.friendReward ?? 0} minOrder={m.minOrder ?? 0} onJoined={(mine) => setLoaded({ phone, mine })} />}
      {given && m.on && !m.canJoin && !m.joined && given !== m.code && <p className={`${box} text-sm`}>{t("Invite codes are for new customers, before their first order.")}</p>}
      {m.code && m.link && <Share m={m} code={m.code} link={m.link} />}
      {m.friends.length > 0 && (
        <div className={box}>
          <h2 className="font-extrabold">{t("Friends who joined")}</h2>
          <p className="text-sm text-kart-muted">{t("You have earned {amount} so far.", { amount: rupee(m.earned) })}</p>
          <ul className="mt-2 divide-y divide-kart-line text-sm">
            {m.friends.map((f, i) => (
              <li key={`${f.joinedAt}-${i}`} className="flex justify-between gap-3 py-2">
                <span>{new Date(f.joinedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                <span className="text-right text-kart-muted">{f.rewardedAt ? (f.reward ? t("{amount} added", { amount: rupee(f.reward) }) : t("First order delivered")) : t("Waiting for their first order")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function NoOffer() {
  const t = useT();
  return <p className={`${box} text-center text-kart-muted`}>{t("There is no invite offer right now.")}</p>;
}

function First({ minOrder }: { minOrder: number }) {
  const t = useT();
  return minOrder ? <p className="mt-1 text-sm text-kart-muted">{t("The first order must be {amount} or more.", { amount: rupee(minOrder) })}</p> : null;
}

function JoinForm({ given, reward, minOrder, onJoined }: { given: string; reward: number; minOrder: number; onJoined: (m: Mine) => void }) {
  const t = useT();
  const [code, setCode] = useState(given);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await accountFetch<Mine>("/api/me/referral", { body: { code } });
    setBusy(false);
    if (r.ok) onJoined(r.data);
    else setError(r.error);
  };
  return (
    <form onSubmit={submit} className={box}>
      <h2 className="font-extrabold">{t("Did a friend invite you?")}</h2>
      <p className="text-sm text-kart-muted">
        {reward ? t("Enter their code and get {amount} in your wallet when your first order is delivered.", { amount: rupee(reward) }) : t("Enter their code before your first order.")}
      </p>
      <First minOrder={minOrder} />
      <div className="mt-3 flex gap-2">
        <input
          required
          aria-label={t("Invite code")}
          placeholder={t("Invite code")}
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={12}
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setError("");
          }}
          className="h-12 w-0 min-w-0 flex-1 rounded-xl border border-kart-line px-3.5 text-base font-bold tracking-widest outline-none placeholder:font-normal placeholder:tracking-normal focus:border-kart-green"
        />
        <PrimaryButton type="submit" disabled={busy}>{t("Use code")}</PrimaryButton>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{t(error)}</p>}
    </form>
  );
}

function Share({ m, code, link }: { m: Mine; code: string; link: string }) {
  const t = useT();
  const mine = m.referrerReward ?? 0;
  const theirs = m.friendReward ?? 0;
  const text = `${theirs ? t("Shop on Pakkinti Basket with my code {code} and get {amount} in your wallet.", { code, amount: rupee(theirs) }) : t("Shop on Pakkinti Basket with my code {code}.", { code })} ${link}`;
  return (
    <div className={`${box} text-center`}>
      <p className="text-5xl" aria-hidden>🎁</p>
      <p className="mt-2 text-lg font-extrabold">
        {mine && theirs
          ? t("You get {mine}, your friend gets {theirs}", { mine: rupee(mine), theirs: rupee(theirs) })
          : mine
            ? t("You get {amount} for each friend", { amount: rupee(mine) })
            : t("Your friend gets {amount}", { amount: rupee(theirs) })}
      </p>
      <p className="mt-1 text-sm text-kart-muted">{t("The reward goes to the wallet when your friend's first order is delivered.")}</p>
      <First minOrder={m.minOrder ?? 0} />
      <div className="mt-4 flex justify-center"><CopyCode code={code} /></div>
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener" className="mt-4 inline-block rounded-xl bg-kart-green px-6 py-3 font-bold text-white hover:bg-kart-green-dark">
        {t("Share on WhatsApp")}
      </a>
    </div>
  );
}
