// Copied from src/lib/search/emoji-library.ts by npm run sync:emoji. Change it there.
// Emoji a store manager can pick as a product's picture, found by English, Telugu or Hindi names.
// The rider and store app keeps its own copy of this file and loose-spelling.ts
// (partner-app/src/emoji); `npm run sync:emoji` in partner-app refreshes it.
import { looseSpelling } from "./loose-spelling";

export type EmojiItem = { emoji: string; name: string; group: string };

// Each line: emoji | name | other words people use for it
const GROUPS: Record<string, string> = {
  Vegetables: `
🍅|Tomato|tamata tamatar tomatalu టమాటా
🧅|Onion|ullipaya ullipayalu ulli pyaz kanda ఉల్లిపాయ
🥔|Potato|aloo bangaladumpa urulagadda బంగాళాదుంప ఆలూ
🥕|Carrot|gajar క్యారెట్
🍆|Brinjal|vankaya eggplant baingan వంకాయ
🌶️|Chilli|mirchi mirapakaya pachimirchi mirapakayalu karam chili మిర్చి మిరపకాయ కారం
🫑|Capsicum|shimla mirch bell pepper క్యాప్సికం
🥒|Cucumber|dosakaya keera kheera beerakaya sorakaya kakarakaya potlakaya dondakaya bottle ridge snake bitter gourd దోసకాయ బీరకాయ సొరకాయ కాకరకాయ దొండకాయ
🎃|Pumpkin|gummadikaya kaddu గుమ్మడికాయ
🥦|Broccoli, cauliflower|gobi cauliflower కాలీఫ్లవర్
🥬|Leafy greens, cabbage|palakura thotakura gongura bachali spinach palak cabbage aaku kura lettuce ఆకుకూర పాలకూర తోటకూర గోంగూర క్యాబేజీ
🌿|Herbs, coriander|kothimeera kotimeera pudina mint dhania karivepaku curry leaves menthikura methi కొత్తిమీర పుదీనా కరివేపాకు మెంతికూర
🍃|Leaves|aaku tamalapaku betel mango leaves mamidaku ఆకు తమలపాకు
🫛|Beans, peas|batani matar chikkudu bean pea okra bendakaya bhindi drumstick munagakaya బఠాణీ చిక్కుడు బెండకాయ మునగకాయ
🌽|Corn|mokkajonna maize sweetcorn bhutta మొక్కజొన్న
🧄|Garlic|vellulli lahsun వెల్లుల్లి
🫚|Ginger|allam adrak అల్లం
🍠|Sweet potato|chilagadadumpa chama dumpa yam kanda shakarkand beetroot చిలగడదుంప బీట్‌రూట్
🍄|Mushroom|puttagodugulu పుట్టగొడుగులు
🥗|Salad, cut vegetables|sprouts molakalu మొలకలు`,
  Fruits: `
🍌|Banana|arati aratipandu aratikaya kela అరటి అరటిపండు
🍎|Apple|seb యాపిల్
🍏|Green apple, guava|jamakaya jama amrud జామకాయ
🥭|Mango|mamidi mamidipandu mamidikaya aam మామిడి మామిడిపండు
🍇|Grapes|draksha angoor kismis raisins ద్రాక్ష
🍊|Orange|kamala narinja battayi mosambi santra కమలా బత్తాయి
🍋|Lemon|nimmakaya nimbu lime నిమ్మకాయ
🍉|Watermelon|puchakaya tarbooz పుచ్చకాయ
🍈|Muskmelon, papaya|kharbuja boppayi papaya melon ఖర్బూజా బొప్పాయి
🍍|Pineapple|anasa ananas అనాస
🍓|Strawberry, pomegranate|danimma anar దానిమ్మ
🥥|Coconut|kobbari kobbarikaya nariyal కొబ్బరి కొబ్బరికాయ
🍐|Pear|berikaya
🍑|Peach|
🍒|Cherry|
🫐|Berries|neredu jamun blueberry నేరేడు
🥝|Kiwi|
🥑|Avocado|
🫒|Olives|`,
  "Rice, dal & grains": `
🍚|Rice|biyyam annam chawal basmati sona masoori బియ్యం అన్నం
🌾|Wheat, atta, flour|godhuma godhumapindi pindi maida gehun ragi jonna sajja millet ravva sooji గోధుమ పిండి రాగి జొన్న రవ్వ
🫘|Beans, whole pulses|rajma chana senagalu alasandalu bobbarlu pesalu minumulu శనగలు పెసలు మినుములు రాజ్మా
🟡|Yellow dal|kandipappu pesarapappu senagapappu pappu dal toor moong కందిపప్పు పెసరపప్పు శనగపప్పు పప్పు
⚪|White dal|minapappu urad మినపప్పు
🟠|Orange dal|masoor erra pappu మసూర్
🟢|Green dal|moong pesalu పచ్చ
🥜|Peanuts|verusenaga palli pallilu groundnut moongphali వేరుశెనగ పల్లీలు
🌰|Dry fruits, nuts|badam jeedipappu kaju cashew almond pista akrot nut బాదం జీడిపప్పు
🥣|Oats, poha, cereal|atukulu cornflakes muesli అటుకులు`,
  "Masala, oil & salt": `
🛢️|Cooking oil|nune tel sunflower groundnut oil నూనె
🫙|Pickle, ghee, jar|pachadi avakaya achar neyyi ghee jam honey tene ketchup sauce పచ్చడి ఆవకాయ నెయ్యి తేనె
🧂|Salt|uppu namak ఉప్పు
🍬|Sugar|panchadara chakkera cheeni పంచదార చక్కెర
🟤|Jaggery|bellam gud బెల్లం
⚫|Pepper, mustard|miriyalu avalu miriyam rai మిరియాలు ఆవాలు
🟫|Masala powder|masala garam dhaniyala podi jeera jeelakarra spice మసాలా పొడి జీలకర్ర ధనియాలు
💛|Turmeric|pasupu haldi పసుపు
🍶|Vinegar, soy sauce|sauce`,
  "Milk & eggs": `
🥛|Milk, buttermilk|palu paalu pala doodh majjiga lassi chaas పాలు మజ్జిగ
🥣|Curd|perugu dahi yogurt పెరుగు
🧈|Butter|venna makkhan వెన్న
🧀|Cheese, paneer|panneer పనీర్
🥚|Eggs|guddu gudlu kodiguddu anda గుడ్డు గుడ్లు
🍼|Baby milk, feeding bottle|baby formula cerelac బేబీ`,
  "Meat & fish": `
🍗|Chicken|kodi murgi kodikura కోడి చికెన్
🍖|Mutton, meat|mamsam meka gosht మాంసం మటన్
🐟|Fish|chepa chepalu machli చేప చేపలు
🦐|Prawns|royyalu royya jhinga shrimp రొయ్యలు
🦀|Crab|peeta peetalu పీత పీతలు`,
  "Snacks & sweets": `
🍿|Popcorn, snacks|mixture namkeen snack మిక్చర్
🍟|Chips|crisps kurkure fries lays చిప్స్
🥨|Murukku, chakli|jantikalu chegodilu muruku జంతికలు మురుకులు
🍪|Biscuits|cookie biscuit బిస్కెట్
🍫|Chocolate|cocoa చాక్లెట్
🍭|Candy|lollipop toffee మిఠాయి
🍡|Laddu, sweets|mithai laddoo ariselu gulab jamun sweet kaja లడ్డు స్వీట్ అరిసెలు
🍮|Payasam, custard|kheer pudding jelly పాయసం
🍦|Ice cream|icecream kulfi ఐస్‌క్రీం
🍜|Noodles|maggi semiya vermicelli నూడుల్స్ సేమియా
🍝|Pasta|macaroni పాస్తా
🥟|Samosa, momos|puff kajjikayalu సమోసా
🥘|Ready-to-eat curry|kura curry biryani కూర బిర్యానీ
🥫|Tinned food|can tin`,
  Bakery: `
🍞|Bread|bun pav బ్రెడ్
🥐|Puff, croissant|
🫓|Chapati, roti|parota paratha papad appadam చపాతీ రొట్టె అప్పడం
🎂|Cake|birthday కేక్
🧁|Cupcake|muffin
🍩|Doughnut|donut
🍕|Pizza|పిజ్జా
🍔|Burger|
🥪|Sandwich|`,
  Drinks: `
🍵|Tea|chai teeaku teapodi టీ
☕|Coffee|kaapi కాఫీ
🥤|Cool drink|soda cola pepsi sprite thumsup కూల్ డ్రింక్
🧃|Juice|rasam frooti maaza జ్యూస్ రసం
💧|Water|neellu neeru pani bisleri నీళ్లు నీరు
⚡|Energy drink|glucose
🧊|Ice|ఐస్`,
  "Soap & personal care": `
🧼|Soap|sabbu sabun సబ్బు
🧴|Shampoo, lotion|cream hairoil sanitizer facewash షాంపూ క్రీమ్
🪥|Toothbrush, toothpaste|brush paste colgate manjan బ్రష్ పేస్ట్
🪒|Razor|blade shaving రేజర్
💄|Make-up|lipstick kajal katuka కాటుక
🌸|Perfume, talcum powder|scent deodorant talc పౌడర్
🩹|Bandage, first aid|plaster cotton
💊|Tablets, health|medicine tablet vitamin మందులు
🩸|Sanitary pads|pad napkin
👶|Baby care, diapers|diaper pampers wipes డైపర్`,
  "Cleaning & home": `
🧺|Washing powder|detergent surf laundry బట్టల పౌడర్
🫧|Dishwash, liquid soap|vim gel bubbles
🧽|Scrubber, sponge|scrub స్క్రబ్బర్
🧹|Broom|cheepuru jhadu mop చీపురు
🪣|Bucket|phenyl floor cleaner బకెట్ ఫినాయిల్
🚽|Toilet cleaner|harpic
🧻|Tissue, toilet paper|napkin roll టిష్యూ
🗑️|Dustbin, garbage bags|chetta చెత్త
🦟|Mosquito killer|doma goodnight allout coil దోమ
💡|Bulb|light బల్బు
🔋|Battery|cell బ్యాటరీ
🕯️|Candle|kovvotti matchbox aggipette కొవ్వొత్తి అగ్గిపెట్టె
🍽️|Plates, utensils|plate vistaraku ginne ప్లేట్ విస్తరాకు
🍳|Pan, cookware|penam tawa పెనం
🥄|Spoon|chencha చెంచా
🔪|Knife|katti కత్తి
🛍️|Bags|sanchi carrybag సంచి`,
  Pooja: `
🪔|Lamp, diya, wicks|deepam pramida pramidalu vattulu diya దీపం ప్రమిద వత్తులు
🛕|Pooja items|puja kumkum agarbatti agarbathi incense camphor karpuram పూజ కుంకుమ అగరబత్తి కర్పూరం
🌼|Marigold, flowers|banti bantipoolu chamanthi poolu puvvulu flower garland పూలు బంతి చామంతి
🌹|Rose|gulabi గులాబీ
💮|Jasmine|malle mallepoolu మల్లె
🪷|Lotus|tamara తామర
🐘|Ganesh idol|vinayaka ganapati వినాయక గణేష్
🎨|Rangoli, colours|muggu muggulu holi gulal ముగ్గు రంగులు
🏺|Pot, kalasham|kunda kalasam కుండ కలశం
🪁|Kite|galipatam గాలిపటం
🎆|Fireworks|crackers tapasulu diwali టపాసులు
🎁|Gift pack|combo hamper బహుమతి`,
  "Stationery & more": `
📓|Notebook|pustakam book పుస్తకం
🖊️|Pen|kalam పెన్
✏️|Pencil|పెన్సిల్
🧸|Toys|bomma toy బొమ్మ
🐶|Pet food|dog cat pedigree కుక్క
🌱|Seeds, plants|vittanalu mokka plant విత్తనాలు మొక్క
📦|Box, other item|packet
🛒|General grocery|kirana కిరాణా`,
};

type Entry = EmojiItem & { nameKeys: string[]; keys: string[]; telugu: string[] };

const TELUGU = /[\u0C00-\u0C7F]/;
// Joiners inside Telugu words are invisible, so people leave them out when typing.
const tidy = (s: string) => s.replace(/[\u200B-\u200D]/g, "");
// Letters only. Written out because the phone app's engine may lack \p{L}.
const split = (s: string) => tidy(s).split(/[^a-zA-Z\u0C00-\u0C7F]+/).filter(Boolean);
const key = (w: string) => looseSpelling(w.length > 3 ? w.replace(/([^s])s$/i, "$1") : w);

const LIBRARY: Entry[] = Object.entries(GROUPS).flatMap(([group, lines]) =>
  lines
    .trim()
    .split("\n")
    .map((line) => {
      const [emoji, name, words] = line.split("|");
      const all = split(words);
      return {
        emoji,
        name,
        group,
        nameKeys: split(name).map(key),
        keys: all.filter((w) => !TELUGU.test(w)).map(key),
        telugu: all.filter((w) => TELUGU.test(w)),
      };
    }),
);

export const EMOJI_GROUPS = Object.keys(GROUPS);
export const EMOJI_LIBRARY: EmojiItem[] = LIBRARY;

/** 0 = no match, higher = closer. `whole` accepts complete words only, not the start of one. */
function closeness(e: Entry, word: string, whole: boolean): number {
  if (TELUGU.test(word)) return e.telugu.includes(word) ? 3 : !whole && e.telugu.some((t) => t.startsWith(word)) ? 1 : 0;
  const k = key(word);
  if (!k) return 0;
  if (e.nameKeys.includes(k)) return 4;
  if (e.keys.includes(k)) return 3;
  if (whole) return 0;
  if (e.nameKeys.some((x) => x.startsWith(k))) return 2;
  return e.keys.some((x) => x.startsWith(k)) ? 1 : 0;
}

/** What the manager types in the search box: every word must match. "" gives the whole library. */
export function searchEmojis(query: string): EmojiItem[] {
  const words = split(query);
  if (!words.length) return query.trim() ? [] : LIBRARY;
  const joined = words.join(""); // "kandi pappu" is kept as "kandipappu"
  return LIBRARY.map((e) => {
    const each = words.map((w) => closeness(e, w, false));
    return { e, score: Math.max(closeness(e, joined, false), each.includes(0) ? 0 : Math.min(...each)) };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.e);
}

/** An emoji typed or pasted into the search box, for one that isn't in the library. */
export function typedEmoji(query: string): string | null {
  const q = query.trim();
  const isEmoji = q.length <= 16 && !/[\sa-zA-Z\u0C00-\u0C7F]/.test(q) && /[\u2600-\u27BF\u2B00-\u2BFF\uD83C-\uD83E]/.test(q);
  return isEmoji ? q : null;
}

/** Likely pictures for a product name. Later words count more: "Tomato Ketchup" is a ketchup. */
export function suggestEmojis(productName: string, max = 6): string[] {
  const words = split(productName.replace(/\(.*?\)/g, " ")).filter((w) => TELUGU.test(w) || w.length > 2);
  const parts = words.flatMap((w, i) => [
    { w, weight: i + 1 },
    ...(i ? [{ w: words[i - 1] + w, weight: i + 1.5 }] : []),
  ]);
  const scored = LIBRARY.map((e) => ({
    emoji: e.emoji,
    score: Math.max(0, ...parts.map(({ w, weight }) => closeness(e, w, true) && weight * 10 + closeness(e, w, true))),
  }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return [...new Set(scored.map((x) => x.emoji))].slice(0, max);
}
