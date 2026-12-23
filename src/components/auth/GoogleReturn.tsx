"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LoginFlow } from "@/components/auth/LoginModal";
import type { Join } from "@/lib/auth";
import { finishGoogle, takeSaved } from "@/lib/google-login";
import { useT } from "@/lib/i18n";
import { syncSession } from "@/lib/session-sync";
import { useUser } from "@/lib/store/user";

const EXPIRED = "This Google login has expired. Please try again.";
const WHY: Record<string, string> = { cancelled: "You closed the Google login. Try again, or use your mobile number.", failed: "Google login did not work. Please try again." };

/** Where Google sends the customer back to. The first time, it asks for the phone number too. */
export function GoogleReturn() {
  const t = useT();
  const router = useRouter();
  const [join, setJoin] = useState<Join | null>(null);
  const [error, setError] = useState("");
  const [back, setBack] = useState("/");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // Google's code works once
    started.current = true;
    const run = async () => {
      const q = new URLSearchParams(window.location.search);
      window.history.replaceState(null, "", window.location.pathname);
      const saved = takeSaved();
      const home = saved?.back ?? "/";
      setBack(home);
      const [code, state, why] = [q.get("code"), q.get("state"), q.get("error")];
      if (why) return setError(WHY[why] ?? EXPIRED);
      if (!code || !state || !saved) return setError(EXPIRED);
      const r = await finishGoogle(code, state, saved.verifier);
      if (!r.ok) return setError(r.error);
      if (r.data.needPhone) return setJoin(r.data);
      useUser.getState().login({ phone: r.data.user.phone, name: r.data.user.name ?? undefined });
      void syncSession();
      router.replace(home);
    };
    void run();
  }, [router]);

  return (
    <div className="mx-auto my-10 w-full max-w-[420px] px-4">
      <div className="rounded-2xl border border-kart-line bg-white p-6">
        {join || error ? (
          <LoginFlow join={join ?? undefined} back={back} notice={error} onDone={() => router.replace(back)} />
        ) : (
          <p role="status" className="py-10 text-center text-kart-muted">{t("Logging you in…")}</p>
        )}
      </div>
    </div>
  );
}
