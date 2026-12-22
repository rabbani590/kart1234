// Shared pieces of every screen.
import { useState, type ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useT } from "./i18n";
import { useNav } from "./nav";
import { c } from "./theme";

export function T({ children, style, bold, small, muted, size, color, center, lines }: {
  children: ReactNode; style?: StyleProp<TextStyle>; bold?: boolean; small?: boolean; muted?: boolean; size?: number; color?: string; center?: boolean; lines?: number;
}) {
  return (
    <Text
      numberOfLines={lines}
      style={[{ color: color ?? (muted ? c.muted : c.ink), fontSize: size ?? (small ? 13 : 15), fontWeight: bold ? "700" : "400", lineHeight: (size ?? (small ? 13 : 15)) * 1.45 }, center && { textAlign: "center" }, style]}
    >
      {children}
    </Text>
  );
}

type Kind = "main" | "plain" | "danger";
export function Button({ label, onPress, kind = "main", disabled, big, style }: { label: string; onPress: () => unknown; kind?: Kind; disabled?: boolean; big?: boolean; style?: StyleProp<ViewStyle> }) {
  const [busy, setBusy] = useState(false);
  const off = disabled || busy;
  // One press at a time, so a double tap can't send the same thing twice.
  const press = async () => {
    setBusy(true);
    try {
      await onPress();
    } finally {
      setBusy(false);
    }
  };
  const fg = kind === "main" ? c.white : kind === "danger" ? c.red : c.greenDark;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={press}
      style={({ pressed }) => [
        s.btn,
        big && { minHeight: 56, borderRadius: 16 },
        kind === "main" ? { backgroundColor: c.green } : { backgroundColor: c.white, borderWidth: 1.5, borderColor: kind === "danger" ? c.red : c.green },
        (pressed || off) && { opacity: 0.6 },
        style,
      ]}
    >
      <Text style={{ color: fg, fontWeight: "700", fontSize: big ? 17 : 15, textAlign: "center" }}>{busy ? "…" : label}</Text>
    </Pressable>
  );
}

export function Card({ children, onPress, style, label }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; label?: string }) {
  if (!onPress) return <View style={[s.card, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.card, style, pressed && { backgroundColor: c.mint }]}>
      {children}
    </Pressable>
  );
}

const TONES = { good: [c.mint, c.greenDark], strong: [c.green, c.white], warn: [c.warnBg, c.warn], bad: [c.redBg, c.red], quiet: [c.bg, c.muted] } as const;
export type Tone = keyof typeof TONES;
export function Pill({ text, tone = "good" }: { text: string; tone?: Tone }) {
  return (
    <View style={{ backgroundColor: TONES[tone][0], borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3, alignSelf: "flex-start" }}>
      <Text style={{ color: TONES[tone][1], fontSize: 12, fontWeight: "700" }}>{text}</Text>
    </View>
  );
}

export function Chips<K extends string>({ options, value, onChange }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(o.key)} style={[s.chip, on && { backgroundColor: c.green, borderColor: c.green }]}>
            <Text style={{ color: on ? c.white : c.ink, fontWeight: "700", fontSize: 13 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Field({ label, style, ...p }: TextInputProps & { label?: string; style?: StyleProp<TextStyle> }) {
  return (
    <View style={{ gap: 4 }}>
      {label ? <T small bold>{label}</T> : null}
      <TextInput accessibilityLabel={label ?? p.placeholder} placeholderTextColor={c.muted} {...p} style={[s.input, p.multiline && { minHeight: 84, textAlignVertical: "top" }, style]} />
    </View>
  );
}

export function OnOff({ label, value, onChange }: { label: string; value: boolean; onChange: (on: boolean) => unknown }) {
  const webThumb = { activeThumbColor: c.white }; // the browser version ignores thumbColor when on
  return <Switch accessibilityLabel={label} value={value} onValueChange={(on) => void onChange(on)} trackColor={{ true: c.green, false: "#B9C7BF" }} thumbColor={c.white} {...webThumb} />;
}

export function Line({ k, v, bold, color }: { k: string; v: string; bold?: boolean; color?: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 3 }}>
      <T muted={!bold} bold={bold} style={{ flexShrink: 1 }}>{k}</T>
      <T bold={bold} color={color} style={{ fontVariant: ["tabular-nums"], fontWeight: bold ? "800" : "600" }}>{v}</T>
    </View>
  );
}

export function Stat({ k, v, color }: { k: string; v: string; color?: string }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: "45%" }}>
      <T small muted>{k}</T>
      <T bold size={20} color={color} style={{ fontVariant: ["tabular-nums"] }}>{v}</T>
    </View>
  );
}
export const Stats = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>{children}</View>;
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: "row", alignItems: "center", gap: 10 }, style]}>{children}</View>;
export const Heading = ({ children }: { children: ReactNode }) => <T bold size={17} style={{ marginTop: 6 }}>{children}</T>;

export function ErrorText({ text }: { text: string }) {
  const t = useT();
  return text ? (
    <View accessibilityRole="alert" style={{ backgroundColor: c.redBg, borderRadius: 12, padding: 12 }}>
      <T bold small color={c.red}>{t(text)}</T>
    </View>
  ) : null;
}
export function Note({ children, tone = "good" }: { children: ReactNode; tone?: "good" | "warn" }) {
  return (
    <View style={{ backgroundColor: TONES[tone][0], borderRadius: 12, padding: 12 }}>
      <T small bold color={TONES[tone][1]}>{children}</T>
    </View>
  );
}
export const Empty = ({ icon, text }: { icon: string; text: string }) => (
  <View style={{ alignItems: "center", paddingVertical: 48, gap: 8 }}>
    <Text style={{ fontSize: 44 }}>{icon}</Text>
    <T muted center>{text}</T>
  </View>
);
export const Loading = () => <ActivityIndicator color={c.green} size="large" style={{ paddingVertical: 48 }} />;

/** A full page: green bar with the title, then scrolling content. */
export function Page({ title, back, right, onRefresh, children, footer, top }: {
  title: string; back?: boolean; right?: ReactNode; onRefresh?: () => Promise<void>; children: ReactNode; footer?: ReactNode; top?: ReactNode;
}) {
  const inset = useSafeAreaInsets();
  const nav = useNav();
  const t = useT();
  const [pulling, setPulling] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ backgroundColor: c.green, paddingTop: inset.top + 10, paddingBottom: 12, paddingHorizontal: 16 }}>
        <View style={[s.column, { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 }]}>
          {back && (
            <Pressable accessibilityRole="button" accessibilityLabel={t("Back")} onPress={nav.back} hitSlop={12} style={{ paddingRight: 6 }}>
              <Text style={{ color: c.white, fontSize: 26, lineHeight: 30 }}>←</Text>
            </Pressable>
          )}
          <Text accessibilityRole="header" numberOfLines={1} style={{ color: c.white, fontSize: 20, fontWeight: "800", flex: 1 }}>{title}</Text>
          {right}
        </View>
      </View>
      {top ? <View style={{ backgroundColor: c.white, borderBottomWidth: 1, borderColor: c.line, paddingHorizontal: 16, paddingVertical: 10 }}><View style={[s.column, { gap: 10 }]}>{top}</View></View> : null}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingBottom: back ? 32 + (footer ? 0 : inset.bottom) : 96 }} // tab pages: room for the store's mic button
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={pulling}
                onRefresh={async () => {
                  setPulling(true);
                  await onRefresh();
                  setPulling(false);
                }}
              />
            ) : undefined
          }
        >
          <View style={[s.column, { gap: 12 }]}>{children}</View>
        </ScrollView>
        {footer ? (
          <View style={{ backgroundColor: c.white, borderTopWidth: 1, borderColor: c.line, padding: 12, paddingBottom: 12 + inset.bottom }}>
            <View style={[s.column, { gap: 8 }]}>{footer}</View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

/** Slides up from the bottom for a short form or a question. */
export function Sheet({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const inset = useSafeAreaInsets();
  const t = useT();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityLabel={t("Close")} style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(6,30,16,0.45)" }]} onPress={onClose} />
        <View style={[s.sheet, { paddingBottom: 16 + inset.bottom }]}>
          <Row style={{ justifyContent: "space-between" }}>
            <T bold size={18} style={{ flexShrink: 1 }}>{title}</T>
            <Pressable accessibilityRole="button" accessibilityLabel={t("Close")} onPress={onClose} hitSlop={12}><T bold size={20} muted>✕</T></Pressable>
          </Row>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingTop: 12 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Runs a server call and keeps its error for the screen to show. */
export function useAction() {
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  };
  return { error, setError, run };
}

export type Tab = { key: string; label: string; icon: string; badge?: number; screen: ReactNode };
export function Tabs({ tabs, value, onChange }: { tabs: Tab[]; value: string; onChange: (k: string) => void }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>{tabs.find((x) => x.key === value)?.screen}</View>
      <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: c.white, borderTopWidth: 1, borderColor: c.line, paddingBottom: inset.bottom }}>
        {tabs.map((x) => {
          const on = x.key === value;
          return (
            <Pressable key={x.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={x.badge ? `${x.label}, ${x.badge}` : x.label} onPress={() => onChange(x.key)} style={{ flex: 1, alignItems: "center", paddingVertical: 8 }}>
              <View style={{ backgroundColor: on ? c.mint : "transparent", borderRadius: 99, paddingHorizontal: 16, paddingVertical: 2 }}>
                <Text style={{ fontSize: 20 }}>{x.icon}</Text>
              </View>
              <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: on ? "800" : "600", color: on ? c.greenDark : c.muted }}>{x.label}</Text>
              {x.badge ? (
                <View style={{ position: "absolute", top: 4, left: "58%", backgroundColor: c.red, borderRadius: 99, minWidth: 18, paddingHorizontal: 5 }}>
                  <Text style={{ color: c.white, fontSize: 11, fontWeight: "800", textAlign: "center" }}>{x.badge}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  column: { width: "100%", maxWidth: 640, alignSelf: "center" }, // readable on tablets and in a browser
  btn: { minHeight: 46, borderRadius: 12, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: c.white, borderRadius: 16, borderWidth: 1, borderColor: c.line, padding: 14, gap: 8 },
  chip: { borderWidth: 1.5, borderColor: c.line, backgroundColor: c.white, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 8 },
  input: { backgroundColor: c.white, borderWidth: 1.5, borderColor: c.line, borderRadius: 12, paddingHorizontal: 14, minHeight: 48, fontSize: 16, color: c.ink },
  sheet: { backgroundColor: c.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, maxHeight: "88%", width: "100%", maxWidth: 640, alignSelf: "center" },
});
