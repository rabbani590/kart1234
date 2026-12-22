import type { ServiceArea } from "@/lib/types";

// Where Pakkinti Basket delivers: every village of Vuyyuru, Kankipadu, Pamarru and Pamidimukkala
// mandals (Krishna district). Katuru is a village of Vuyyuru mandal with its own pincode.
// Villages are from the census list and pincodes from India Post; centres are approximate
// and delivery times are guesses until real deliveries are timed.
//
// `city` is the mandal. Some pincodes cross a mandal border, so one pincode can appear in
// several areas. `villagesOnly` marks pincodes that lie mostly outside the four mandals:
// there we deliver only when the address names one of our villages (or the shopper picked it).
//
// These are the areas the shop started with. The admin adds more towns at /admin/towns; they are
// saved on the server and join the same list through setAddedAreas(), so read the list when you
// need it and don't copy it at start-up.
//
// A GPS point is serviceable when it is within an area's radiusKm (or this) of its centre.
export const SERVICE_RADIUS_KM = 6;

type Village = [english: string, telugu: string];
const area = (
  id: string, name: string, city: string, pincode: string, etaMinutes: number, lat: number, lng: number,
  villages: Village[] = [], more: Pick<ServiceArea, "villagesOnly" | "radiusKm"> = {},
): ServiceArea => ({ id, name, city, pincode, etaMinutes, lat, lng, villages, ...more });
const EDGE = { villagesOnly: true, radiusKm: 2 };

const firstAreas: ServiceArea[] = [
  // Vuyyuru mandal
  area("vuyyuru-town", "Vuyyuru Town", "Vuyyuru", "521165", 10, 16.3667, 80.8442),
  area("vuyyuru-kcp", "KCP Colony", "Vuyyuru", "521165", 12, 16.3712, 80.8521),
  area("vuyyuru-bus-stand", "Bus Stand Area", "Vuyyuru", "521165", 10, 16.3631, 80.8398),
  area("katuru", "Katuru", "Vuyyuru", "521164", 20, 16.4218, 80.859, [
    ["Katuru", "కాటూరు"], ["Kadavakollu", "కడవకొల్లు"], ["Kalavapamula", "కలవపాముల"], ["Veeravalli Mokhasa", "వీరవల్లి మొఖాసా"],
  ]),
  area("akunuru", "Akunuru", "Vuyyuru", "521245", 20, 16.3971, 80.8174, [
    ["Akunuru", "ఆకునూరు"], ["Peda Ogirala", "పెద ఓగిరాల"], ["China Ogirala", "చిన ఓగిరాల"],
  ]),
  area("mudunuru", "Mudunuru", "Vuyyuru", "521261", 25, 16.4035, 80.9036, [["Mudunuru", "ముదునూరు"], ["Bollapadu", "బొల్లపాడు"]]),
  area("jabarlapudi", "Jabarlapudi", "Vuyyuru", "521390", 25, 16.392, 80.915, [
    ["Jabarlapudi", "జబర్లపూడి"], ["Ramachandrapuram", "రామచంద్రపురం"],
  ], { villagesOnly: true, radiusKm: 3 }),
  area("saipuram", "Saipuram", "Vuyyuru", "521256", 20, 16.374, 80.896, [["Saipuram", "సాయిపురం"]], EDGE),

  // Kankipadu mandal
  area("kankipadu", "Kankipadu", "Kankipadu", "521151", 25, 16.4352, 80.7686, [
    ["Kankipadu", "కంకిపాడు"], ["Edupugallu", "ఈడుపుగల్లు"], ["Punadipadu", "పునాదిపాడు"], ["Uppaluru", "ఉప్పలూరు"],
    ["Manthena", "మంతెన"], ["Davuluru", "దావులూరు"], ["Godavarru", "గొడవర్రు"], ["Madduru", "మద్దూరు"], ["Prodduturu", "ప్రొద్దుటూరు"],
    ["Kandalampadu", "కందలంపాడు"], ["Konathanapadu", "కోణతనపాడు"],
  ]),
  area("kolavennu", "Kolavennu", "Kankipadu", "521153", 25, 16.4321, 80.7946, [["Kolavennu", "కోలవెన్ను"]]),
  area("neppalle", "Neppalle", "Kankipadu", "521245", 25, 16.4107, 80.8044, [
    ["Neppalle", "నెప్పల్లి"], ["Kunderu", "కుందేరు"], ["Chalivendrapalem", "చలివేంద్రపాలెం"], ["Jagannadhapuram", "జగన్నాథపురం"],
  ]),
  area("tenneru", "Tenneru", "Kankipadu", "521260", 30, 16.4843, 80.8142, [["Tenneru", "తెన్నేరు"], ["Maredumaka", "మారేడుమాక"]], { villagesOnly: true, radiusKm: 3 }),
  area("velpuru-kankipadu", "Velpuru (Kankipadu)", "Kankipadu", "521104", 35, 16.498, 80.76, [["Velpuru", "వేల్పూరు"]], EDGE),

  // Pamarru mandal
  area("pamarru", "Pamarru", "Pamarru", "521157", 25, 16.3227, 80.9602, [
    ["Pamarru", "పామర్రు"], ["Kurumaddali", "కురుమద్దాలి"], ["Pasumarru", "పసుమర్రు"], ["Kondiparru", "కొండిపర్రు"], ["Jujjavaram", "జుజ్జవరం"],
    ["Uruturu", "ఉరుటూరు"], ["Undrapudi", "ఉండ్రపూడి"], ["Rimmanapudi", "రిమ్మనపూడి"], ["Zamidaggumilli", "జమీదగ్గుమిల్లి"], ["Balliparru", "బల్లిపర్రు"],
    ["Kapavaram", "కాపవరం"], ["Mallavaram", "మల్లవరం"], ["Mir Imam Palem", "మీర్ ఇమాం పాలెం"], ["Polavaram", "పోలవరం"], ["Raparala", "రాపర్ల"],
  ]),
  area("nimmakuru", "Nimmakuru", "Pamarru", "521158", 30, 16.2703, 80.9967, [
    ["Nimmakuru", "నిమ్మకూరు"], ["Nimmaluru", "నిమ్మలూరు"], ["Nibhanupudi", "నిభానుపూడి"], ["Prakarla", "ప్రాకర్ల"],
  ]),
  area("pedamaddali", "Pedamaddali", "Pamarru", "521390", 25, 16.3467, 80.9533, [["Pedamaddali", "పెదమద్దాలి"], ["Addada", "అడ్డాడ"]]),
  area("zamigolvepalle", "Zami Golvepalle", "Pamarru", "521322", 25, 16.3677, 80.963, [
    ["Zami Golvepalle", "జమీ గొల్వేపల్లి"], ["Komaravolu", "కొమరవోలు"],
  ], { villagesOnly: true, radiusKm: 3 }),
  area("kanumuru", "Kanumuru", "Pamarru", "521256", 25, 16.3398, 80.9022, [["Kanumuru", "కనుమూరు"]], EDGE),
  area("ainampudi", "Ainampudi", "Pamarru", "521356", 30, 16.35, 80.997, [["Ainampudi", "ఐనంపూడి"]], EDGE),
  area("yelakurru", "Yelakurru", "Pamarru", "521156", 35, 16.268, 81.015, [["Yelakurru", "ఎలకుర్రు"]], EDGE),

  // Pamidimukkala mandal
  area("pamidimukkala", "Pamidimukkala", "Pamidimukkala", "521250", 25, 16.2934, 80.8671, [
    ["Pamidimukkala", "పమిడిముక్కల"], ["Veeranki", "వీరంకి"], ["Aginiparru", "అగినిపర్రు"], ["Alinakipalem", "అలీనకీపాలెం"], ["Ameenapuram", "అమీనాపురం"],
    ["Chennuruvaripalem", "చెన్నూరువారిపాలెం"], ["Choragudi", "చోరగుడి"], ["Gurrala Lanka", "గుర్రాల లంక"], ["Krishnapuram", "కృష్ణాపురం"],
    ["Mamillapalle", "మామిళ్లపల్లి"], ["Padikondalapalem", "పడికొండలపాలెం"], ["Penumatcha", "పెనుమత్స"],
  ]),
  area("mantada", "Mantada", "Pamidimukkala", "521256", 20, 16.3566, 80.8802, [
    ["Mantada", "మంటాడ"], ["Gurazada", "గురజాడ"], ["Marrivada", "మర్రివాడ"], ["Tadanki", "తాడంకి"], ["Gopuvanipalem", "గోపువానిపాలెం"], ["Velpuru", "వేల్పూరు"],
  ]),
  area("meduru", "Meduru", "Pamidimukkala", "521247", 30, 16.2759, 80.8474, [
    ["Meduru", "మేడూరు"], ["Kuderu", "కూడేరు"], ["Inapuru", "ఐనపూరు"], ["Lankapalle", "లంకపల్లి"], ["Lankapalle Lanka", "లంకపల్లి లంక"], ["Sreerangapuram", "శ్రీరంగపురం"],
  ]),
  area("kapileswarapuram", "Kapileswarapuram", "Pamidimukkala", "521246", 20, 16.3033, 80.8834, [
    ["Kapileswarapuram", "కపిలేశ్వరపురం"], ["Hanumanthapuram", "హనుమంతపురం"],
  ]),
  area("inampudi", "Inampudi", "Pamidimukkala", "521138", 30, 16.3033, 80.906, [["Inampudi", "ఇనంపూడి"], ["Mullapudi", "ముళ్ళపూడి"]], EDGE),
  area("fathelanka", "Fathelanka", "Pamidimukkala", "521165", 25, 16.306, 80.8505, [["Fathelanka", "ఫతేలంక"]], EDGE),
];

/** An area the admin added; `cityTe` is the town or mandal's name in Telugu. */
export type AddedArea = ServiceArea & { cityTe?: string };

/** Every area we deliver to: the ones above, then the admin's. */
export const serviceAreas: ServiceArea[] = [...firstAreas];
/** The mandals and towns we serve, in the same order. */
export const serviceMandals = [...new Set(firstAreas.map((a) => a.city))];

/** Puts the admin's areas in the lists above, in place of the ones given before. */
export function setAddedAreas(added: AddedArea[]) {
  const ids = new Set(firstAreas.map((a) => a.id));
  serviceAreas.splice(0, Infinity, ...firstAreas, ...added.filter((a) => !ids.has(a.id)));
  serviceMandals.splice(0, Infinity, ...new Set(serviceAreas.map((a) => a.city)));
  for (const m of Object.keys(MANDAL_TE)) if (!FIRST_MANDALS.has(m)) delete MANDAL_TE[m];
  for (const a of added) if (a.cityTe && !FIRST_MANDALS.has(a.city)) MANDAL_TE[a.city] = [a.cityTe];
}

/** Telugu names of the admin's areas, for the translations. */
export const addedNames = (added: AddedArea[]): Record<string, string> =>
  Object.fromEntries(added.flatMap((a) => [...a.villages, ...(a.cityTe ? [[a.city, a.cityTe] as [string, string]] : [])]).filter(([, te]) => te));

export const areasForPincode = (pincode: string) => serviceAreas.filter((a) => a.pincode === pincode);

// "Peda Ogirala" and "Pedaogirala", "Neppalle" and "Nepalli", "Veeranki" and "Viranki" are the same place.
const spell = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\d]/gu, "")
    .replace(/aa/g, "a")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/th/g, "t")
    .replace(/dh/g, "d")
    .replace(/(.)\1/g, "$1")
    .replace(/[ei]$/, "i");

/** Does the text contain this place name as its own words? "Katuru Road" is a street, not Katuru. */
function namesIn(text: string) {
  const words = text
    .replace(/[\p{L}\p{M}]+\s+(road|rd|రోడ్డు|రోడ్)(?![\p{L}\p{M}])\.?/giu, " , ")
    .split(/[^\p{L}\p{M}\d]+/u)
    .filter(Boolean);
  const said = words.flatMap((w, i) => [w, w + (words[i + 1] ?? ""), w + (words[i + 1] ?? "") + (words[i + 2] ?? "")].map(spell));
  // Telugu adds endings to the name itself: "కాటూరులో" is "in Katuru".
  return (place: string) => {
    const p = spell(place);
    return said.some((w) => w === p || (/[\u0C00-\u0C7F]/.test(p) && p.length > 3 && w.startsWith(p)));
  };
}

const MANDAL_TE: Record<string, string[]> = {
  Vuyyuru: ["ఉయ్యూరు", "వుయ్యూరు"],
  Kankipadu: ["కంకిపాడు"],
  Pamarru: ["పామర్రు"],
  Pamidimukkala: ["పమిడిముక్కల"],
};
const FIRST_MANDALS = new Set(Object.keys(MANDAL_TE));

/** The mandal named in the text, if any. */
export function mandalNamedIn(text: string): string | null {
  const said = namesIn(text);
  return serviceMandals.find((m) => [m, ...(MANDAL_TE[m] ?? [])].some(said)) ?? null;
}

/** The area whose locality or village is named in the text (the mandal's own name doesn't count). */
export function areaNamedIn(text: string, areas: ServiceArea[] = serviceAreas): ServiceArea | null {
  const said = namesIn(text);
  const mandal = mandalNamedIn(text);
  const found = areas.filter((a) =>
    [a.name.replace(/ (colony|area)$/i, "").replace(/ \(.*/, ""), ...a.villages.flat()].some(
      (v) => v !== a.city && !MANDAL_TE[a.city]?.includes(v) && said(v),
    ),
  );
  // Same village name in two mandals: the mandal decides. "Bus stand, Kankipadu" is not Vuyyuru's bus stand.
  return found.find((a) => a.city === mandal) ?? found.find((a) => !mandal || a.villages.length) ?? null;
}

/** The area an order belongs to: the village named in the address, else the area the shopper picked, else the pincode's main one. */
export function areaForAddress(pincode: string, address: string, pickedId?: string): ServiceArea | null {
  const areas = areasForPincode(pincode);
  return areaNamedIn(address, areas) ?? areas.find((a) => a.id === pickedId) ?? areas.find((a) => !a.villagesOnly) ?? null;
}

/** Why areaForAddress found nothing for this pincode. */
export function notServedText(pincode: string) {
  const villages = areasForPincode(pincode).flatMap((a) => a.villages.map(([v]) => v));
  return villages.length ? `In this pincode we deliver only to ${villages.join(", ")}.` : "We don't deliver to this pincode yet.";
}
