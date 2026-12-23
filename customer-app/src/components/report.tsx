import { useState } from "react";
import { Pressable, View } from "react-native";
import { api } from "@/lib/api";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { paidOnline } from "@/lib/pay";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import type { Issue, IssueKind, Order } from "@/lib/types";
import { PhotoPicker } from "./photos";
import { Btn, Chip, Emoji, Empty, Field, Notice, Radio, Sheet, Txt } from "./ui";

export const REPORT_KINDS: { id: IssueKind; label: string; icon: string }[] = [
  { id: "missing", label: "Missing", icon: "❓" },
  { id: "damaged", label: "Damaged", icon: "💔" },
  { id: "wrong", label: "Wrong item", icon: "🔄" },
  { id: "expired", label: "Expired or bad", icon: "🗓️" },
];

/** Missing, damaged, wrong or expired items: the server decides if the refund is paid at once. */
export function ReportSheet({ order, onClose, onDone }: { order: Order; onClose: () => void; onDone: (o: Order) => void }) {
  const t = useT();
  const unit = useUnit();
  const left = (id: number) => (order.lines.find((l) => l.productId === id)?.qty ?? 0) - (order.issues ?? []).filter((i) => i.productId === id).reduce((n, i) => n + i.qty, 0);
  const lines = order.lines.filter((l) => left(l.productId) > 0);
  const [pid, setPid] = useState(lines[0]?.productId ?? 0);
  const [qty, setQty] = useState(1);
  const [kind, setKind] = useState<IssueKind>("missing");
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Issue | null>(null);
  const line = lines.find((l) => l.productId === pid);

  if (done) {
    return (
      <Sheet open title={t("Report a problem")} onClose={onClose}>
        <Empty icon="✅" title={done.status === "refunded" ? t(order.paymentKind === "khata" ? "{amount} is taken off your khata. Sorry about that!" : paidOnline(order) ? "{amount} goes back to the account you paid from. Banks take up to 10 working days." : "{amount} is in your Pakkinti wallet. Sorry about that!", { amount: rupee(done.refund) }) : paidOnline(order) ? t("Thanks. The store will check this within 24 hours. If approved, {amount} goes back to the account you paid from.", { amount: rupee(done.refund) }) : t("Thanks. The store will check this. Once approved, {amount} goes to your {place}.", { amount: rupee(done.refund), place: t(order.paymentKind === "khata" ? "Khata" : "Pakkinti Wallet") })} />
        <Btn title={t("Done")} onPress={onClose} />
      </Sheet>
    );
  }
  return (
    <Sheet open title={t("Report a problem")} onClose={onClose}>
      {!lines.length && <Txt>{t("You've already reported every item in this order.")}</Txt>}
      {lines.length > 0 && <Txt bold>{t("Which item?")}</Txt>}
      {lines.map((l) => (
        <Pressable key={l.productId} onPress={() => { setPid(l.productId); setQty(1); }} accessibilityRole="radio" accessibilityState={{ selected: pid === l.productId }} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Radio on={pid === l.productId} /><Emoji size={24}>{l.icon}</Emoji>
          <Txt style={{ flex: 1 }}>{t(l.name)} · {unit(l.unit)}</Txt><Txt color={C.muted}>× {left(l.productId)}</Txt>
        </Pressable>
      ))}
      {line && (
        <>
          <Txt bold>{t("What went wrong?")}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {REPORT_KINDS.map((k) => <Chip key={k.id} title={`${k.icon} ${t(k.label)}`} on={kind === k.id} onPress={() => setKind(k.id)} />)}
          </View>
          {left(pid) > 1 && (
            <>
              <Txt bold>{t("How many?")}</Txt>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {Array.from({ length: left(pid) }, (_, i) => <Chip key={i} title={String(i + 1)} on={qty === i + 1} onPress={() => setQty(i + 1)} />)}
              </View>
            </>
          )}
          <Field label={t("Anything else? (optional)")} value={note} onChangeText={setNote} maxLength={200} multiline />
          <PhotoPicker photos={photos} onChange={setPhotos} />
          {error ? <Notice kind="error">{t(error)}</Notice> : null}
          <Btn title={t("Ask for {amount} back", { amount: rupee(line.price * qty) })} busy={busy} onPress={async () => {
            setBusy(true);
            const r = await api<{ issue: Issue; order: Order }>(`/api/orders/${order.id}/issues`, { body: { productId: pid, qty, kind, ...(note.trim() ? { note: note.trim() } : {}), ...(photos.length ? { photos } : {}) } });
            setBusy(false);
            if (!r.ok) return setError(r.error);
            onDone(r.data.order);
            void useSession.getState().refresh();
            setDone(r.data.issue);
          }} />
        </>
      )}
    </Sheet>
  );
}
