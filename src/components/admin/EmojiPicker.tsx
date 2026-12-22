"use client";

import { useEffect, useRef, useState } from "react";
import { EMOJI_GROUPS, searchEmojis, suggestEmojis, typedEmoji, type EmojiItem } from "@/lib/search/emoji-library";
import { inputCls } from "./ui";

/** Shows the chosen emoji; opens a library searchable in English, Telugu and Hindi names. */
export function EmojiPicker({ value, productName, onPick }: { value: string; productName: string; onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Emoji ${value}. Choose another`}
        onClick={() => setOpen(true)}
        className="mt-1 flex h-11 items-center gap-2 rounded-xl border border-kart-line px-3 font-bold text-kart-green-dark hover:bg-kart-mint"
      >
        <span className="text-2xl" aria-hidden>
          {value}
        </span>
        Choose
      </button>
      {open && (
        <Library
          value={value}
          productName={productName}
          onClose={close}
          onPick={(emoji) => {
            onPick(emoji);
            close();
          }}
        />
      )}
    </>
  );
}

function Library({ value, productName, onPick, onClose }: { value: string; productName: string; onPick: (emoji: string) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const suggested = suggestEmojis(productName);
  const own = typedEmoji(q);
  const found = searchEmojis(q);

  useEffect(() => {
    search.current?.focus();
    // Escape closes the library only, not the product form behind it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const tile = (emoji: string, name: string, key = name) => (
    <button
      key={key}
      type="button"
      title={name}
      aria-pressed={emoji === value}
      onClick={() => onPick(emoji)}
      className={`flex min-h-20 flex-col items-center gap-1 rounded-xl border p-2 text-center text-xs font-semibold leading-tight hover:bg-kart-mint ${
        emoji === value ? "border-kart-green bg-kart-mint" : "border-kart-line"
      }`}
    >
      <span className="text-3xl leading-none" aria-hidden>
        {emoji}
      </span>
      {name}
    </button>
  );
  const grid = (items: EmojiItem[]) => <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{items.map((e) => tile(e.emoji, e.name))}</div>;

  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-[rgba(6,30,16,0.45)] md:items-center" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose an emoji"
        onClick={(e) => e.stopPropagation()}
        className="flex h-[85vh] w-full max-w-xl flex-col rounded-t-3xl bg-white p-5 shadow-kart-lg md:h-[70vh] md:rounded-3xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Choose an emoji</h2>
          <button type="button" aria-label="Close emoji library" onClick={onClose} className="grid size-9 place-items-center rounded-full bg-kart-offwhite text-xl hover:bg-kart-mint">
            ×
          </button>
        </div>
        <input
          ref={search}
          type="search"
          aria-label="Search emojis"
          placeholder="Search: tomato, ullipaya, పాలు"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // don't submit the product form
            const first = own ?? (q.trim() ? found[0]?.emoji : undefined);
            if (first) onPick(first);
          }}
          className={inputCls}
        />
        <div className="mt-3 flex-1 space-y-4 overflow-y-auto">
          {own ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{tile(own, "Use this one")}</div>
          ) : q.trim() ? (
            found.length ? grid(found) : <p className="py-8 text-center text-sm text-kart-muted">Nothing found. Try another word, or paste any emoji here.</p>
          ) : (
            <>
              {suggested.length > 0 && (
                <section>
                  <h3 className="mb-2 text-sm font-extrabold">For “{productName.trim()}”</h3>
                  <div className="flex flex-wrap gap-2">
                    {suggested.map((emoji) => (
                      <button key={emoji} type="button" aria-label={`Suggested ${emoji}`} aria-pressed={emoji === value} onClick={() => onPick(emoji)} className={`grid size-14 place-items-center rounded-xl border text-3xl hover:bg-kart-mint ${emoji === value ? "border-kart-green bg-kart-mint" : "border-kart-line"}`}>
                        {emoji}
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {EMOJI_GROUPS.map((group) => (
                <section key={group}>
                  <h3 className="mb-2 text-sm font-extrabold">{group}</h3>
                  {grid(found.filter((e) => e.group === group))}
                </section>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
