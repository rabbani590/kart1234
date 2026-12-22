// What someone sees who registered but is not approved yet: the form in three steps, then
// where it stands. Every step is saved on the server, so they can close the app in between.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { whereAmI } from "../location";
import { useLang, useT } from "../i18n";
import { PhotoBox } from "../PhotoBox";
import { useSession } from "../session";
import { Hour } from "../store/Hours";
import { c } from "../theme";
import { Button, Card, ErrorText, Field, Loading, Note, OnOff, Page, Row, Sheet, T, useAction } from "../ui";
import { useLoad } from "../usePoll";
import { Choice, LangButton } from "./parts";
import type { Application, Choices, Details, Paper } from "./types";

type Loaded = { application: Application };

export function ApplyApp() {
  const t = useT();
  const { data, error, reload } = useLoad<Loaded>("/api/partner/me", 60_000);
  const choices = useLoad<Choices>("/api/partner");
  const [newer, setNewer] = useState<{ from: Application; now: Application } | null>(null); // the server's answer to the last save, until the next load
  const loaded = data?.application;
  if (!loaded || !choices.data) {
    return (
      <Page title={t("Registration")} right={<LangButton />}>
        {error || choices.error ? <ErrorText text={error || choices.error} /> : <Loading />}
        <Leave />
      </Page>
    );
  }
  const a = newer?.from === loaded ? newer.now : loaded;
  const set = (now: Application) => setNewer({ from: loaded, now });
  return a.status === "draft" || a.status === "changes" ? <Form a={a} choices={choices.data} set={set} /> : <Standing a={a} reload={reload} />;
}

// ---------- Where it stands ----------

function Standing({ a, reload }: { a: Application; reload: () => Promise<void> }) {
  const t = useT();
  const { logout } = useSession();
  const rider = a.role === "rider";
  const view = {
    submitted: { icon: "⏳", title: "We are checking your registration", text: "We check your papers and may call you. Open this app again to see the answer." },
    approved: { icon: "🎉", title: "You are approved!", text: rider ? "Log in as a rider with your phone number and the PIN you chose." : "Log in as a store with your phone number and the password you chose. Then add your items." },
    rejected: { icon: "🙏", title: "We could not approve your registration", text: "" },
  }[a.status as "submitted" | "approved" | "rejected"];
  return (
    <Page title={t("Registration")} right={<LangButton />} onRefresh={reload}>
      <Card style={{ alignItems: "center", paddingVertical: 28 }}>
        <Text style={{ fontSize: 56 }}>{view.icon}</Text>
        <T bold size={19} center>{t(view.title)}</T>
        {view.text ? <T center muted>{t(view.text)}</T> : null}
        <T small muted center>{a.role === "store" ? a.details.shopName : a.details.name} · {a.phone}</T>
      </Card>
      {a.message ? <Note tone="warn">{a.message}</Note> : null}
      {a.status === "approved" ? <Button big label={t("Go to login")} onPress={logout} /> : <Button kind="plain" label={t("Check again")} onPress={reload} />}
      {a.status !== "approved" && <Leave canDelete />}
    </Page>
  );
}

function Leave({ canDelete }: { canDelete?: boolean }) {
  const t = useT();
  const { call, logout } = useSession();
  const { error, run } = useAction();
  const [ask, setAsk] = useState(false);
  return (
    <View style={{ gap: 10, marginTop: 12 }}>
      <Button kind="plain" label={t("Log out")} onPress={logout} />
      {canDelete && <Button kind="danger" label={t("Delete my registration")} onPress={() => setAsk(true)} />}
      <Sheet title={t("Delete my registration")} open={ask} onClose={() => setAsk(false)}>
        <T>{t("Your form and all your photos are deleted. You can register again later.")}</T>
        <ErrorText text={error} />
        <Button
          kind="danger"
          label={t("Yes, delete it")}
          onPress={async () => {
            if (await run(() => call("DELETE", "/api/partner/me"))) await logout();
          }}
        />
      </Sheet>
    </View>
  );
}

// ---------- The form ----------

const STEPS = ["Details", "Photos", "Payment"];

function Form({ a, choices, set }: { a: Application; choices: Choices; set: (a: Application) => void }) {
  const t = useT();
  const { call } = useSession();
  const { error, run } = useAction();
  const [step, setStep] = useState(0);
  const [f, setF] = useState<Details>(() => (a.role === "store" ? { openHour: 9, closeHour: 21, ...a.details } : a.details));
  const [agreed, setAgreed] = useState(false);
  const change = (x: Partial<Details>) => setF((old) => ({ ...old, ...x }));
  const last = step === STEPS.length - 1;

  const save = async () => {
    const r = await call<Loaded>("PATCH", "/api/partner/me", f);
    set(r.application);
    return r.application;
  };
  const go = (to: number) =>
    run(async () => {
      await save();
      setStep(to);
    });
  const send = () =>
    run(async () => {
      const now = await save();
      if (now.missing.length) throw new Error(`${t("Still needed")}: ${now.missing.map((x) => t(x)).join(", ")}`);
      set((await call<Loaded>("POST", "/api/partner/submit", { consent: true })).application);
    });

  return (
    <Page
      key={step} // each step starts at the top
      title={t(a.role === "rider" ? "Register as a rider" : "Register your shop")}
      right={<LangButton />}
      top={
        <Row>
          {STEPS.map((s, i) => (
            <Pressable key={s} accessibilityRole="tab" accessibilityState={{ selected: i === step }} onPress={() => go(i)} style={{ flex: 1, gap: 4 }}>
              <View style={{ height: 5, borderRadius: 9, backgroundColor: i <= step ? c.green : c.line }} />
              <T small bold={i === step} muted={i !== step} lines={1}>{i + 1}. {t(s)}</T>
            </Pressable>
          ))}
        </Row>
      }
      footer={
        <>
          <ErrorText text={error} />
          <Row>
            {step > 0 && <Button big kind="plain" label={t("Back")} onPress={() => go(step - 1)} />}
            <Button big style={{ flex: 1 }} label={t(last ? "Send registration" : "Save and continue")} disabled={last && !agreed} onPress={() => (last ? send() : go(step + 1))} />
          </Row>
        </>
      }
    >
      {a.status === "changes" && a.message ? <Note tone="warn">{`${t("Please correct this and send it again:")}\n${a.message}`}</Note> : null}
      {step === 0 && (a.role === "rider" ? <RiderDetails f={f} change={change} choices={choices} /> : <ShopDetails f={f} change={change} choices={choices} />)}
      {step === 1 && <Papers a={a} set={set} kind={f.kind} />}
      {step === 2 && <Payment f={f} change={change} role={a.role} />}
      {last && (
        <Card>
          <Row>
            <View style={{ flex: 1 }}>
              <T small>{t(a.role === "rider" ? "I am 18 or older. These details are true, and Pakkinti Basket may keep them and my papers to check my registration and pay me." : "I run this shop. These details are true, and Pakkinti Basket may keep them and my papers to check my registration and pay me.")}</T>
            </View>
            <OnOff label={t("I agree")} value={agreed} onChange={setAgreed} />
          </Row>
          <T small muted>{t("Only you and the Pakkinti Basket admin can see your papers and bank details.")}</T>
        </Card>
      )}
      {step === 0 && a.status === "draft" && <T small muted center>{t("A form that is not sent is deleted after {n} days.", { n: a.draftDays })}</T>}
      {step === 0 && <Leave canDelete />}
    </Page>
  );
}

type Part = { f: Details; change: (x: Partial<Details>) => void; choices: Choices };

function AreaChoice({ f, change, choices }: Part) {
  const t = useT();
  const { lang } = useLang();
  const [mandal, setMandal] = useState(() => choices.areas.find((x) => x.id === f.homeAreaId)?.mandal ?? "");
  const mandals = new Map(choices.areas.map((x) => [x.mandal, lang === "te" ? x.mandalTe : x.mandal]));
  return (
    <>
      <Choice label={t("Mandal")} value={mandal} onChange={setMandal} options={[...mandals].map(([key, label]) => ({ key, label }))} />
      {mandal ? <Choice label={t("Town or village")} value={f.homeAreaId ?? ""} onChange={(homeAreaId) => change({ homeAreaId })} options={choices.areas.filter((x) => x.mandal === mandal).map((x) => ({ key: x.id, label: lang === "te" ? x.nameTe : x.name }))} /> : null}
    </>
  );
}

function RiderDetails({ f, change, choices }: Part) {
  const t = useT();
  const motor = choices.vehicles.find((v) => v.id === f.vehicleType)?.licence;
  return (
    <>
      <Field label={t("Your full name")} autoComplete="name" value={f.name ?? ""} onChangeText={(name) => change({ name })} maxLength={60} />
      <AreaChoice f={f} change={change} choices={choices} />
      <Choice label={t("What do you ride?")} value={f.vehicleType ?? ""} onChange={(vehicleType) => change({ vehicleType })} options={choices.vehicles.map((v) => ({ key: v.id, label: t(v.name) }))} />
      {motor && (
        <>
          <Field label={t("Bike number")} placeholder="AP 16 AB 1234" autoCapitalize="characters" autoCorrect={false} value={f.vehicle ?? ""} onChangeText={(vehicle) => change({ vehicle })} maxLength={20} />
          <Field label={t("Driving licence number")} autoCapitalize="characters" autoCorrect={false} value={f.drivingLicence ?? ""} onChangeText={(drivingLicence) => change({ drivingLicence })} maxLength={20} />
        </>
      )}
    </>
  );
}

function ShopDetails({ f, change, choices }: Part) {
  const t = useT();
  const { error, run } = useAction();
  const kind = choices.kinds.find((k) => k.id === f.kind);
  const located = f.lat !== undefined;
  const locate = () =>
    run(async () => {
      const here = await whereAmI().catch(() => {
        throw new Error("Couldn't find where you are. Turn on location for this app and try again.");
      });
      change(here);
    });
  return (
    <>
      <Choice label={t("What kind of shop is it?")} value={f.kind ?? ""} onChange={(k) => change({ kind: k })} options={choices.kinds.map((k) => ({ key: k.id, label: `${k.icon} ${t(k.name)}` }))} />
      <Field label={t("Shop name")} value={f.shopName ?? ""} onChangeText={(shopName) => change({ shopName })} maxLength={80} />
      <Field label={t("Owner's full name")} autoComplete="name" value={f.name ?? ""} onChangeText={(name) => change({ name })} maxLength={60} />
      <Field label={t("Shop phone, for customers")} inputMode="tel" value={f.shopPhone ?? ""} onChangeText={(v) => change({ shopPhone: v.replace(/\D/g, "").slice(0, 10) })} />
      <AreaChoice f={f} change={change} choices={choices} />
      <Field label={t("Shop address")} multiline value={f.address ?? ""} onChangeText={(address) => change({ address })} maxLength={300} />
      <Card>
        <T bold>{t("Shop on the map")}</T>
        <T small muted>{t(located ? "Saved. Press again if you were not at the shop." : "Press this while you are at the shop, so riders find you.")}</T>
        <Button kind={located ? "plain" : "main"} label={located ? `✓ ${t("Location saved")}` : `📍 ${t("Use my location now")}`} onPress={locate} />
        <ErrorText text={error} />
      </Card>
      <Card>
        <Hour label={t("Opens at")} value={f.openHour!} onChange={async (openHour) => change({ openHour })} />
        <Hour label={t("Closes at")} value={f.closeHour!} onChange={async (closeHour) => change({ closeHour })} />
        <T small muted>{t("The same hour for both means open all day.")}</T>
      </Card>
      {kind?.licenceName && (
        <>
          <Field label={t(kind.licenceName)} autoCapitalize="characters" autoCorrect={false} value={f.licence ?? ""} onChangeText={(licence) => change({ licence })} maxLength={80} />
          <Field label={t("Name on the licence, if it is not the shop's name")} value={f.legalName ?? ""} onChangeText={(legalName) => change({ legalName })} maxLength={120} />
        </>
      )}
      {f.kind === "medical" && <Field label={t("Pharmacist's name and registration number")} value={f.pharmacist ?? ""} onChangeText={(pharmacist) => change({ pharmacist })} maxLength={120} />}
      <Field label={t("About the shop, for customers (optional)")} multiline value={f.about ?? ""} onChangeText={(about) => change({ about })} maxLength={300} />
    </>
  );
}

const HINTS: Record<string, string> = {
  photo: "Your face, clearly seen",
  idProof: "PAN card, voter ID or driving licence. If you send Aadhaar, cover the first 8 digits.",
  drivingLicence: "The side with your name and photo",
  pharmacist: "Registration certificate",
  bankProof: "First page of the passbook, or a cancelled cheque",
  logo: "Customers see it",
  shopPhoto: "From the front, with the name board. Customers see it.",
};

function Papers({ a, set, kind }: { a: Application; set: (a: Application) => void; kind?: string }) {
  const t = useT();
  const { call } = useSession();
  const [shown, setShown] = useState<Record<string, string>>({}); // by kind and version, for this visit only
  const key = (p: Paper) => `${p.kind}:${p.version}`;
  return (
    <>
      <T muted small>{t("Take clear photos in good light, so that every word can be read.")}</T>
      {a.papers.map((p) => (
        <PhotoBox
          key={p.kind}
          title={t(p.label) + (p.required ? "" : ` (${t("optional")})`)}
          hint={t(p.kind === "licence" ? (kind === "medical" ? "Form 20 and Form 21, together in one photo" : "FSSAI certificate") : (HINTS[p.kind] ?? ""))}
          uri={shown[key(p)]}
          icon={p.sent ? "✅" : "📷"}
          state={p.sent ? <T small bold color={c.greenDark}>✓ {t("Uploaded")}</T> : p.required ? <T small bold color={c.warn}>{t("Needed")}</T> : null}
          longest={p.kind === "logo" ? 800 : 1600}
          onPick={async (photo) => {
            const r = await call<Loaded>("PUT", `/api/partner/papers/${p.kind}`, { data: photo.data });
            set(r.application);
            const now = r.application.papers.find((x) => x.kind === p.kind);
            if (now) setShown((s) => ({ ...s, [key(now)]: photo.uri }));
          }}
          onRemove={p.sent ? async () => set((await call<Loaded>("DELETE", `/api/partner/papers/${p.kind}`)).application) : undefined}
        >
          {p.sent && !shown[key(p)] ? (
            <See
              load={async () => {
                const r = await call<{ type: string; data: string }>("GET", `/api/partner/papers/${p.kind}`);
                setShown((s) => ({ ...s, [key(p)]: `data:${r.type};base64,${r.data}` }));
              }}
            />
          ) : null}
        </PhotoBox>
      ))}
    </>
  );
}

function See({ load }: { load: () => Promise<void> }) {
  const t = useT();
  const { error, run } = useAction();
  return (
    <>
      <Button kind="plain" label={t("See the photo")} onPress={() => run(load)} />
      <ErrorText text={error} />
    </>
  );
}

function Payment({ f, change, role }: Omit<Part, "choices"> & { role: Application["role"] }) {
  const t = useT();
  const p = f.payout ?? {};
  const set = (x: Details["payout"]) => change({ payout: { ...p, ...x } });
  return (
    <>
      <T bold>{t("Where should we send your money?")}</T>
      <T small muted>{t(role === "rider" ? "Fill in your UPI ID or your bank account." : "UPI ID or bank account. You can also leave this empty for now.")}</T>
      <Field label={t("UPI ID")} placeholder="name@bank" autoCapitalize="none" autoCorrect={false} value={p.upi ?? ""} onChangeText={(upi) => set({ upi: upi.trim() })} maxLength={80} />
      <Card>
        <T bold>{t("Bank account")}</T>
        <Field label={t("Name on the account")} value={p.holder ?? ""} onChangeText={(holder) => set({ holder })} maxLength={80} />
        <Field label={t("Account number")} inputMode="numeric" value={p.account ?? ""} onChangeText={(v) => set({ account: v.replace(/\D/g, "") })} maxLength={18} />
        <Field label="IFSC" placeholder="SBIN0001234" autoCapitalize="characters" autoCorrect={false} value={p.ifsc ?? ""} onChangeText={(v) => set({ ifsc: v.toUpperCase().replace(/\s/g, "") })} maxLength={11} />
      </Card>
    </>
  );
}
