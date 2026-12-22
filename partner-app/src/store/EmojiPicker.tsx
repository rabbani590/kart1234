import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { EMOJI_GROUPS, searchEmojis, suggestEmojis, typedEmoji, type EmojiItem } from "../emoji/emoji-library";
import { c } from "../theme";
import { Button, Chips, Field, Row, T } from "../ui";

/** The chosen emoji with a Choose button; the library opens right below it. */
export function EmojiPicker({ value, productName, onPick }: { value: string; productName: string; onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [group, setGroup] = useState(EMOJI_GROUPS[0]);
  const pick = (emoji: string) => {
    onPick(emoji);
    setOpen(false);
    setQ("");
  };
  const own = typedEmoji(q);
  const suggested = suggestEmojis(productName);
  const found = q.trim() ? searchEmojis(q) : searchEmojis("").filter((e) => e.group === group);
  const items: EmojiItem[] = own ? [{ emoji: own, name: "Use this one", group: "" }] : found;

  return (
    <View style={{ gap: 10 }}>
      <T small bold>Emoji</T>
      <Row>
        <Text style={{ fontSize: 40, lineHeight: 52 }}>{value}</Text>
        <Button kind="plain" label={open ? "Close" : "Choose emoji"} onPress={() => setOpen(!open)} />
      </Row>
      {open && (
        <>
          <Field label="Search emojis" placeholder="tomato, ullipaya, పాలు" value={q} onChangeText={setQ} autoCorrect={false} />
          {!q.trim() && (
            <>
              {suggested.length > 0 && (
                <>
                  <T small muted>For “{productName.trim()}”</T>
                  <Row style={{ flexWrap: "wrap" }}>
                    {suggested.map((emoji) => (
                      <Tile key={emoji} emoji={emoji} label={`Suggested ${emoji}`} on={emoji === value} onPress={() => pick(emoji)} />
                    ))}
                  </Row>
                </>
              )}
              <Chips value={group} onChange={setGroup} options={EMOJI_GROUPS.map((g) => ({ key: g, label: g }))} />
            </>
          )}
          {items.length === 0 && <T muted>Nothing found. Try another word, or type any emoji here.</T>}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {items.map((e) => (
              <Tile key={e.name} emoji={e.emoji} name={e.name} label={e.name} on={e.emoji === value} onPress={() => pick(e.emoji)} />
            ))}
          </View>
        </>
      )}
    </View>
  );
}

function Tile({ emoji, name, label, on, onPress }: { emoji: string; name?: string; label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [
        { alignItems: "center", gap: 2, padding: 8, borderRadius: 12, borderWidth: 1.5, borderColor: on ? c.green : c.line, backgroundColor: on || pressed ? c.mint : c.white },
        name ? { flexBasis: "30%", flexGrow: 1, maxWidth: "32%" } : { minWidth: 56 },
      ]}
    >
      <Text style={{ fontSize: 30, lineHeight: 40 }}>{emoji}</Text>
      {name ? <T small center lines={2}>{name}</T> : null}
    </Pressable>
  );
}
