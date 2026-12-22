// Building blocks in the Pakkinti Basket look, used by every screen.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState, type ComponentProps, type ReactNode } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useT } from "@/lib/i18n";
import { C, shadow } from "@/lib/theme";

export type IconName = ComponentProps<typeof Ionicons>["name"];

export function Icon({ name, size = 22, color = C.ink }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

type TxtProps = TextProps & { size?: number; bold?: boolean; heavy?: boolean; color?: string; center?: boolean };
export function Txt({ size = 14, bold, heavy, color = C.ink, center, style, ...rest }: TxtProps) {
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[{ fontSize: size, color, fontWeight: heavy ? "800" : bold ? "700" : "400" }, center && { textAlign: "center" }, style]}
    />
  );
}

/** Emoji pictures stand in for product photos. */
export function Emoji({ children, size, style }: { children: ReactNode; size: number; style?: StyleProp<TextStyle> }) {
  return (
    <Text allowFontScaling={false} accessible={false} style={[{ fontSize: size, lineHeight: Math.round(size * 1.3), textAlign: "center" }, style]}>
      {children}
    </Text>
  );
}

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

export function Header({ title, right, sub }: { title: string; right?: ReactNode; sub?: string }) {
  const t = useT();
  const top = useSafeAreaInsets().top;
  return (
    <View style={[s.header, { paddingTop: top + 6 }]}>
      <Pressable onPress={goBack} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Back")} style={s.back}>
        <Icon name="arrow-back" size={24} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Txt size={18} heavy numberOfLines={1} accessibilityRole="header">{title}</Txt>
        {sub ? <Txt size={12} color={C.muted} numberOfLines={1}>{sub}</Txt> : null}
      </View>
      {right}
    </View>
  );
}

/** A page with a back header, scrolling body and an optional fixed footer. */
export function Page({ title, sub, right, children, footer, onRefresh, bg = C.offwhite, pad = 16 }: {
  title: string; sub?: string; right?: ReactNode; children: ReactNode; footer?: ReactNode; onRefresh?: () => Promise<unknown>; bg?: string; pad?: number;
}) {
  const bottom = useSafeAreaInsets().bottom;
  const [refreshing, setRefreshing] = useState(false);
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: bg }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Header title={title} sub={sub} right={right} />
      <ScrollView
        contentContainerStyle={{ padding: pad, gap: 12, paddingBottom: 24 + (footer ? 0 : bottom) }}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh && (
          <RefreshControl refreshing={refreshing} colors={[C.green]} tintColor={C.green} onRefresh={async () => {
            setRefreshing(true);
            await onRefresh();
            setRefreshing(false);
          }} />
        )}
      >
        {children}
      </ScrollView>
      {footer ? <View style={[s.footer, { paddingBottom: bottom + 12 }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (!onPress) return <View style={[s.card, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.card, style, pressed && { opacity: 0.8 }]}>
      {children}
    </Pressable>
  );
}

export function Btn({ title, onPress, kind = "main", busy, disabled, icon, style, small }: {
  title: string; onPress: () => void; kind?: "main" | "soft" | "plain" | "danger"; busy?: boolean; disabled?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>; small?: boolean;
}) {
  const off = disabled || busy;
  const [bg, fg, border] = {
    main: [C.green, C.white, C.green],
    soft: [C.mint, C.greenDark, C.green],
    plain: [C.white, C.ink, C.line],
    danger: [C.white, C.red, C.line],
  }[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}
    >
      {busy ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Icon name={icon} size={small ? 16 : 19} color={fg} />}
          <Txt size={small ? 13 : 16} bold color={fg} center style={{ flexShrink: 1 }}>{title}</Txt>
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, error, style, ...input }: TextInputProps & { label: string; error?: string; style?: StyleProp<ViewStyle> }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ gap: 5 }, style]}>
      <Txt size={13} bold>{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#94A69B"
        maxFontSizeMultiplier={1.4}
        {...input}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[s.input, { borderColor: error ? C.red : focus ? C.green : C.line }]}
      />
      {error ? <Txt size={12} color={C.red}>{error}</Txt> : null}
    </View>
  );
}

/** A panel that slides up from the bottom. */
export function Sheet({ open, title, onClose, children, footer }: { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const t = useT();
  const bottom = useSafeAreaInsets().bottom;
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end" }} behavior="padding">
        <Pressable style={s.shade} onPress={onClose} accessibilityLabel={t("Close")} />
        <View style={[s.sheet, { paddingBottom: bottom + 16 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", padding: 16, paddingBottom: 8 }}>
            <Txt size={18} heavy style={{ flex: 1 }}>{title}</Txt>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Close")}>
              <Icon name="close" size={24} color={C.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {footer ? <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Empty({ icon, title, text, action, onAction }: { icon: string; title: string; text?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 48, paddingHorizontal: 24, gap: 8 }}>
      <Emoji size={56}>{icon}</Emoji>
      <Txt size={18} heavy center>{title}</Txt>
      {text ? <Txt color={C.muted} center>{text}</Txt> : null}
      {action && onAction ? <Btn title={action} onPress={onAction} style={{ marginTop: 10, minWidth: 180 }} /> : null}
    </View>
  );
}

export const Loading = () => <ActivityIndicator size="large" color={C.green} style={{ marginVertical: 60 }} />;

export function Notice({ kind = "info", children }: { kind?: "info" | "warn" | "error"; children: ReactNode }) {
  const [bg, fg] = { info: [C.mint, C.greenDeep], warn: [C.amberSoft, C.amber], error: [C.redSoft, C.red] }[kind];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 12, padding: 12 }} accessibilityLiveRegion="polite">
      <Txt size={13} bold color={fg}>{children}</Txt>
    </View>
  );
}

export function Chip({ title, on, onPress }: { title: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={[s.chip, on && { backgroundColor: C.mint, borderColor: C.green }]}>
      <Txt size={13} bold color={on ? C.greenDark : C.ink}>{title}</Txt>
    </Pressable>
  );
}

export function Radio({ on }: { on: boolean }) {
  return <Icon name={on ? "radio-button-on" : "radio-button-off"} color={on ? C.green : "#A9B8AF"} />;
}

export function LinkRow({ icon, title, sub, onPress, right }: { icon: IconName; title: string; sub?: string; onPress: () => void; right?: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.linkRow, pressed && { backgroundColor: C.offwhite }]}>
      <View style={s.linkIcon}><Icon name={icon} size={19} color={C.greenDark} /></View>
      <View style={{ flex: 1 }}>
        <Txt size={15} bold>{title}</Txt>
        {sub ? <Txt size={12} color={C.muted}>{sub}</Txt> : null}
      </View>
      {right ?? <Icon name="chevron-forward" size={18} color={C.muted} />}
    </Pressable>
  );
}

export const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 10, backgroundColor: C.white, borderBottomWidth: 1, borderColor: C.line },
  back: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  footer: { backgroundColor: C.white, borderTopWidth: 1, borderColor: C.line, padding: 12, gap: 8 },
  card: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14, gap: 8 },
  btn: { minHeight: 50, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  btnSmall: { minHeight: 38, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  input: { minHeight: 48, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, color: C.ink, backgroundColor: C.white },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(6,30,16,0.45)" },
  sheet: { backgroundColor: C.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: "85%" },
  chip: { borderWidth: 1.5, borderColor: C.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.white },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  linkIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: C.mint, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center" },
  shadow,
});
