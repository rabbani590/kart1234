// Festival calendar. Each festival shows on the home page `lead` days before it
// starts, with its kits and pooja items. 2027 dates are from the Andhra Pradesh
// government holiday list (G.O.Rt.No.2231); Ramzan and Bakrid move with the moon.
// Add next year's dates here once the government list is out.

export type Festival = {
  id: string;
  name: string;
  icon: string;
  start: string; // YYYY-MM-DD, first day
  end?: string; // last day, for festivals longer than one day
  kits: string[]; // recipe kit slugs (src/lib/data/recipes.ts)
  groups: string[]; // product groups to feature
  wish: string; // greeting shown on the banner
  tint: string; // tailwind gradient
  lead?: number; // days before the festival to start showing it (default 21)
};

export const FESTIVALS: Festival[] = [
  {
    id: "christmas-2026", name: "Christmas", icon: "🎄", start: "2026-12-25",
    kits: ["christmas", "cool-drinks-party", "party-snacks"],
    groups: ["plum-cake", "vanilla-ice-cream", "cola", "paper-plates", "paper-cups"],
    wish: "Merry Christmas! Cake, biryani and drinks delivered in minutes.", tint: "from-red-100 to-emerald-50", lead: 14,
  },
  {
    id: "sankranti-2027", name: "Sankranti", icon: "🪁", start: "2027-01-14", end: "2027-01-16",
    kits: ["sankranti-festival", "pooja-essentials", "sudden-guests"],
    groups: ["rangoli-colours", "paper-kites", "jaggery", "desi-ghee", "marigold-garland-banti", "mango-leaves-toranam", "murukku"],
    wish: "Bhogi, Sankranti and Kanuma: muggulu colours, kites and pongali items, all in one place.", tint: "from-amber-100 to-orange-50",
  },
  {
    id: "shivaratri-2027", name: "Maha Shivaratri", icon: "🔱", start: "2027-03-06",
    kits: ["maha-shivaratri"],
    groups: ["toned-fresh-milk", "banana-robusta", "dates-kharjura", "deepam-oil", "cotton-wicks-vattulu"],
    wish: "Milk for abhishekam and fruits for your upavasam.", tint: "from-sky-100 to-indigo-50", lead: 10,
  },
  {
    id: "ramzan-2027", name: "Ramzan", icon: "🌙", start: "2027-03-10",
    kits: ["ramzan-sheer-khurma", "mutton-biryani"],
    groups: ["dates-kharjura", "vermicelli-semiya", "cashew-nuts", "mutton-curry-cut", "full-cream-milk"],
    wish: "Eid Mubarak! Sheer khurma, dates and biryani essentials.", tint: "from-emerald-100 to-teal-50", lead: 30,
  },
  {
    id: "holi-2027", name: "Holi", icon: "🌈", start: "2027-03-22",
    kits: ["holi"],
    groups: ["herbal-holi-colours", "sweet-lassi", "spicy-mixture"],
    wish: "Play safe with herbal colours, then cool down with lassi.", tint: "from-pink-100 to-yellow-50", lead: 10,
  },
  {
    id: "ugadi-2027", name: "Ugadi", icon: "🌼", start: "2027-04-07",
    kits: ["ugadi-pachadi", "pooja-essentials", "pulihora"],
    groups: ["raw-mango", "jaggery", "tamarind", "mango-leaves-toranam", "marigold-garland-banti"],
    wish: "Happy new year! Six tastes for Ugadi pachadi and a toranam for the door.", tint: "from-lime-100 to-yellow-50",
  },
  {
    id: "rama-navami-2027", name: "Sri Rama Navami", icon: "🏹", start: "2027-04-15",
    kits: ["sri-rama-navami"],
    groups: ["jaggery", "black-pepper", "moong-dal", "betel-leaves-tamalapaku"],
    wish: "Panakam and vadapappu for Sri Rama Navami.", tint: "from-orange-100 to-amber-50", lead: 10,
  },
  {
    id: "bakrid-2027", name: "Bakrid", icon: "🌙", start: "2027-05-17",
    kits: ["mutton-biryani", "mutton-curry", "ramzan-sheer-khurma"],
    groups: ["mutton-curry-cut", "basmati-rice", "biryani-masala", "dates-kharjura"],
    wish: "Eid al-Adha Mubarak! Mutton, biryani rice and masalas.", tint: "from-emerald-100 to-lime-50", lead: 10,
  },
  {
    id: "varalakshmi-2027", name: "Varalakshmi Vratham", icon: "🪷", start: "2027-08-13",
    kits: ["varalakshmi-vratham", "pooja-essentials"],
    groups: ["varalakshmi-vratham-kit", "lotus-flower", "jasmine-flowers-malle-poolu", "betel-leaves-tamalapaku", "fresh-coconut"],
    wish: "Vratham kit, lotus and jasmine for Varalakshmi Ammavaru.", tint: "from-pink-100 to-amber-50", lead: 14,
  },
  {
    id: "krishnashtami-2027", name: "Krishnashtami", icon: "🪈", start: "2027-08-24",
    kits: ["krishnashtami"],
    groups: ["salted-butter", "thick-curd", "poha-atukulu", "jaggery"],
    wish: "Butter, curd and atukulu for little Krishna.", tint: "from-sky-100 to-yellow-50", lead: 10,
  },
  {
    id: "vinayaka-chavithi-2027", name: "Vinayaka Chavithi", icon: "🐘", start: "2027-09-04",
    kits: ["vinayaka-chavithi", "pooja-essentials"],
    groups: ["clay-ganesh-idol-eco", "rice-flour", "marigold-garland-banti", "mango-leaves-toranam", "fresh-coconut"],
    wish: "Book your eco clay Ganesha early, with everything for kudumulu.", tint: "from-orange-100 to-rose-50",
  },
  {
    id: "dasara-2027", name: "Dasara", icon: "🏵️", start: "2027-10-07", end: "2027-10-09",
    kits: ["dasara", "pooja-essentials", "sudden-guests"],
    groups: ["marigold-garland-banti", "lemon", "fresh-coconut", "kumkum", "pasupu-pooja-turmeric"],
    wish: "Durgashtami and Vijayadasami: flowers, lemons and coconuts for ayudha pooja.", tint: "from-yellow-100 to-red-50",
  },
  {
    id: "deepavali-2027", name: "Deepavali", icon: "🪔", start: "2027-10-29",
    kits: ["deepavali", "gulab-jamun", "sudden-guests"],
    groups: ["clay-diyas", "deepam-oil", "cotton-wicks-vattulu", "rangoli-colours", "gulab-jamun-mix"],
    wish: "Diyas, rangoli and sweets for a bright Deepavali.", tint: "from-amber-100 to-fuchsia-50",
  },
  {
    id: "karthika-2027", name: "Karthika Pournami", icon: "🪔", start: "2027-11-13",
    kits: ["karthika-deepam"],
    groups: ["clay-diyas", "cotton-wicks-vattulu", "deepam-oil", "banana-leaves"],
    wish: "Diyas and wicks for Karthika deepalu.", tint: "from-amber-100 to-sky-50", lead: 10,
  },
  {
    id: "christmas-2027", name: "Christmas", icon: "🎄", start: "2027-12-25",
    kits: ["christmas", "cool-drinks-party", "party-snacks"],
    groups: ["plum-cake", "vanilla-ice-cream", "cola", "paper-plates"],
    wish: "Merry Christmas! Cake, biryani and drinks delivered in minutes.", tint: "from-red-100 to-emerald-50", lead: 14,
  },
];

const DAY = 86_400_000;
// Dates are local Indian dates; compare at IST midnight.
const istDay = (ms: number) => Math.floor((ms + 5.5 * 3_600_000) / DAY);
const dayOf = (ymd: string) => Math.floor(Date.parse(`${ymd}T00:00:00Z`) / DAY);

export type FestivalStatus = { festival: Festival; daysLeft: number; today: boolean };

export function festivalStatus(f: Festival, now: number): FestivalStatus | null {
  const today = istDay(now);
  const start = dayOf(f.start);
  const end = dayOf(f.end ?? f.start);
  if (today > end) return null;
  return { festival: f, daysLeft: Math.max(0, start - today), today: today >= start };
}

/** Festivals coming up within their lead time (or happening today), soonest first. */
export function upcomingFestivals(now: number): FestivalStatus[] {
  return FESTIVALS.map((f) => festivalStatus(f, now))
    .filter((s): s is FestivalStatus => !!s && s.daysLeft <= (s.festival.lead ?? 21))
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

/** Every festival that hasn't ended yet, soonest first (the calendar page). */
export function festivalCalendar(now: number): FestivalStatus[] {
  return FESTIVALS.map((f) => festivalStatus(f, now)).filter((s): s is FestivalStatus => !!s);
}

export const festivalById = (id: string) => FESTIVALS.find((f) => f.id === id);

export function festivalDateLabel(f: Festival, lang: "en" | "te" = "en") {
  const fmt = (ymd: string) =>
    new Date(`${ymd}T00:00:00Z`).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "short", weekday: "short", timeZone: "UTC" });
  return f.end ? `${fmt(f.start)} – ${fmt(f.end)}` : fmt(f.start);
}
