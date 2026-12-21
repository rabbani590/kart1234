"use client";

import { useState } from "react";
import { RECIPE_VIDEOS, youtubeSearchUrl } from "@/lib/data/recipe-videos";
import { useT } from "@/lib/i18n";
import { useLiteMode } from "@/components/easy/LiteMode";

// Cooking video for a recipe. Shows the thumbnail first and loads YouTube's player
// only when tapped, so the page stays fast on phones. Plays inside the page.
export function RecipeVideo({ slug, dish }: { slug: string; dish: string }) {
  const t = useT();
  const v = RECIPE_VIDEOS[slug];
  const [playing, setPlaying] = useState(false);
  const lite = useLiteMode();
  const search = (
    <a
      href={youtubeSearchUrl(dish)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-kart-green"
    >
      {t(v ? "More videos on YouTube" : "Watch how to make it on YouTube")} ↗
    </a>
  );

  if (!v) {
    return (
      <section className="rounded-2xl border border-kart-line p-3.5">
        <h2 className="mb-1 text-lg font-bold">▶️ {t("Cooking video")}</h2>
        {search}
      </section>
    );
  }

  return (
    <section>
      <h2 className="mb-2 text-lg font-bold">▶️ {t("Watch how to make it")}</h2>
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-black">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&playsinline=1`}
            title={t(dish)}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={t("Play video: {name}", { name: t(dish) })}
            className="group absolute inset-0 size-full"
          >
            {lite ? (
              <span className="absolute inset-x-0 bottom-3 text-center text-xs font-semibold text-white/80">
                {t("Lite mode: video picture not loaded. Tap to play (uses data).")}
              </span>
            ) : (
            // eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnail, no need for image optimisation
            <img
              src={`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`}
              alt=""
              loading="lazy"
              className="size-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
            />
            )}
            <span className="absolute inset-0 grid place-items-center">
              <span className="grid h-12 w-17 place-items-center rounded-2xl bg-red-600 text-white shadow-lg transition-transform group-hover:scale-110">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
            </span>
          </button>
        )}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-xs text-kart-muted">{t("Video by {channel} on YouTube", { channel: v.channel })}</p>
        {search}
      </div>
    </section>
  );
}
