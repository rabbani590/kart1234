// What the WhatsApp ordering chat says, in English and Telugu.
import type { WaChat } from "../db";

type Vars = Record<string, string | number>;

const TEXT = {
  welcome: [
    "Namaste! 👋 Welcome to *Pakkinti Basket*.\n\nSend your shopping list here, for example:\n2 kg onion\n1 litre milk\n12 eggs\n\nI'll reply with the bill, and you pay when it arrives. For a person, call {phone}.",
    "నమస్తే! 👋 *పక్కింటి బాస్కెట్* కి స్వాగతం.\n\nమీ సరుకుల జాబితా ఇక్కడ పంపండి. ఉదాహరణకు:\n2 కిలోలు ఉల్లిపాయలు\n1 లీటర్ పాలు\n12 గుడ్లు\n\nనేను బిల్లు పంపుతాను, సరుకులు వచ్చాక డబ్బు ఇవ్వండి. మాట్లాడాలంటే {phone} కి కాల్ చేయండి.",
  ],
  again: ["Same as last time", "గత ఆర్డర్ మళ్లీ"],
  myOrder: ["Where's my order?", "నా ఆర్డర్ ఎక్కడ?"],
  otherLang: ["తెలుగు", "English"],
  bill: ["🛒 *Your order*", "🛒 *మీ ఆర్డర్*"],
  items: ["Items", "సరుకులు"],
  delivery: ["Delivery", "డెలివరీ"],
  free: ["FREE", "ఉచితం"],
  handling: ["Handling", "హ్యాండ్లింగ్"],
  fee_platform: ["Platform fee", "ప్లాట్‌ఫామ్ ఫీజు"],
  fee_zone: ["Long-distance fee", "దూర ప్రాంత ఛార్జీ"],
  fee_late: ["Late-night fee", "అర్ధరాత్రి ఛార్జీ"],
  fee_busy: ["Busy-hour fee", "రద్దీ సమయ ఛార్జీ"],
  fee_surge: ["High-demand fee", "అధిక డిమాండ్ ఛార్జీ"],
  total: ["Total", "మొత్తం"],
  askPay: [
    "To order, choose how you'll pay the rider, or reply *CASH* or *UPI*. You can also send more items.",
    "ఆర్డర్ చేయడానికి, డెలివరీ అప్పుడు ఎలా చెల్లిస్తారో ఎంచుకోండి, లేదా *CASH* లేదా *UPI* అని పంపండి. ఇంకా సరుకులు కూడా పంపవచ్చు.",
  ],
  cash: ["Order, pay cash", "ఆర్డర్ · నగదు"],
  upi: ["Order, pay by UPI", "ఆర్డర్ · UPI"],
  change: ["Change", "మార్చండి"],
  changeAsk: [
    "What would you like to change? You can also type *remove milk* or *milk = 3*.",
    "ఏం మార్చాలి? *పాలు వద్దు* లేదా *పాలు = 3* అని కూడా పంపవచ్చు.",
  ],
  changeTitle: ["Change my order", "ఆర్డర్ మార్చండి"],
  newAddress: ["Different address", "వేరే చిరునామా"],
  removeRow: ["Remove", "తీసేయండి"],
  clearAll: ["Clear everything", "అన్నీ తీసేయండి"],
  cleared: ["Your list is empty now. Send a new list whenever you like.", "మీ జాబితా ఖాళీ చేశాను. కొత్త జాబితా ఎప్పుడైనా పంపండి."],
  askAddress: [
    "📍 Where should we deliver? Send your *house number, street, landmark and pincode* in one message, or share your location (📎 › Location).",
    "📍 ఎక్కడికి డెలివరీ చేయాలి? *ఇంటి నంబర్, వీధి, గుర్తు, పిన్‌కోడ్* ఒకే మెసేజ్‌లో పంపండి, లేదా మీ లొకేషన్ షేర్ చేయండి (📎 › Location).",
  ],
  askHouse: ["Got it, {area}. Now send your *house number, street and a landmark*.", "సరే, {area}. ఇప్పుడు మీ *ఇంటి నంబర్, వీధి, గుర్తు* పంపండి."],
  askArea: ["Which area is this address in?", "ఈ చిరునామా ఏ ప్రాంతంలో ఉంది?"],
  chooseArea: ["Choose area", "ప్రాంతం ఎంచుకోండి"],
  notServed: ["Sorry, we don't deliver there yet. We deliver in {areas}. Send another address to continue.", "క్షమించండి, అక్కడికి ఇంకా డెలివరీ లేదు. మేము {areas} లో డెలివరీ చేస్తాము. వేరే చిరునామా పంపండి."],
  notFound: ["❌ Not found: {names}", "❌ దొరకలేదు: {names}"],
  unsure: ["❓ “{said}”: did you mean {name}? If so, send that name.", "❓ “{said}”: {name} కావాలా? అయితే ఆ పేరు పంపండి."],
  checkQty: ["⚠️ Please check the quantity of {name}.", "⚠️ {name} పరిమాణం ఒకసారి చూడండి."],
  soldOut: ["⚠️ {name} is sold out, so I left it out.", "⚠️ {name} అయిపోయింది, అందుకే చేర్చలేదు."],
  otherPack: ["ℹ️ {name} {unit} is sold out, so I added {other} × {n}.", "ℹ️ {name} {unit} అయిపోయింది, అందుకే {other} × {n} చేర్చాను."],
  onlyLeft: ["⚠️ Only {n} left of {name}.", "⚠️ {name} {n} మాత్రమే ఉన్నాయి."],
  maxQty: ["⚠️ {name}: the most per order is {n}.", "⚠️ {name}: ఒక ఆర్డర్‌కు గరిష్ఠం {n}."],
  tooMany: ["⚠️ One WhatsApp order can have {n} different items. I left out the rest.", "⚠️ ఒక WhatsApp ఆర్డర్‌లో {n} రకాల సరుకులు మాత్రమే. మిగతావి చేర్చలేదు."],
  nothing: [
    "Sorry, I couldn't find that. Send items and quantities, like *2 kg onion, 1 litre milk*. For a person, call {phone}.",
    "క్షమించండి, అది దొరకలేదు. *2 కిలోలు ఉల్లిపాయలు, 1 లీటర్ పాలు* లాగా సరుకులు, పరిమాణం పంపండి. మాట్లాడాలంటే {phone} కి కాల్ చేయండి.",
  ],
  notInList: ["That isn't in your list.", "అది మీ జాబితాలో లేదు."],
  closed: ["🌙 The store is closed now. We open at {time}. I'll keep your list; send *order* after that.", "🌙 స్టోర్ ఇప్పుడు మూసి ఉంది. {time} కి తెరుస్తాము. మీ జాబితా ఉంచుతాను; ఆ తర్వాత *order* అని పంపండి."],
  paused: ["⏸️ Deliveries to {area} are paused right now. Please send *order* again a little later.", "⏸️ {area} కి డెలివరీ ప్రస్తుతం ఆపాము. కొంచెం సేపటి తర్వాత *order* అని పంపండి."],
  codLimit: ["Pay on delivery is only up to ₹{limit}. Please remove something, or pay online at {url}", "డెలివరీ అప్పుడు చెల్లింపు ₹{limit} వరకు మాత్రమే. కొన్ని తీసేయండి, లేదా ఆన్‌లైన్‌లో చెల్లించండి: {url}"],
  priceChanged: ["ℹ️ The bill changed since the last message. Please check it.", "ℹ️ గత మెసేజ్ తర్వాత బిల్లు మారింది. దయచేసి చూడండి."],
  oldBill: ["ℹ️ That was an older bill. This is the latest one.", "ℹ️ అది పాత బిల్లు. ఇది తాజా బిల్లు."],
  placed: [
    "✅ *Order #{id} is placed.*\nTotal ₹{total}, {pay}.\n📍 {address}\nUsual delivery time: about {eta} minutes.\n\nSend *status* to check it, or *cancel order* before packing starts.",
    "✅ *ఆర్డర్ #{id} నమోదైంది.*\nమొత్తం ₹{total}, {pay}.\n📍 {address}\nసాధారణ డెలివరీ సమయం: సుమారు {eta} నిమిషాలు.\n\nఆర్డర్ చూడటానికి *status* అని, ప్యాకింగ్ ముందు రద్దుకు *cancel order* అని పంపండి.",
  ],
  payCash: ["cash to the rider", "రైడర్‌కు నగదు"],
  payUpi: ["UPI to the rider", "రైడర్‌కు UPI"],
  already: ["You've already placed this order: #{id}. Send *status* to check it.", "ఈ ఆర్డర్ ఇప్పటికే నమోదైంది: #{id}. చూడటానికి *status* అని పంపండి."],
  noOrders: ["You have no orders yet. Send your shopping list to start.", "మీకు ఇంకా ఆర్డర్లు లేవు. మొదలుపెట్టడానికి మీ జాబితా పంపండి."],
  deliveryCode: ["Tell the rider this code at the door: *{code}*", "రైడర్ వచ్చినప్పుడు ఈ కోడ్ చెప్పండి: *{code}*"],
  status: ["Order #{id} (₹{total}): *{status}*", "ఆర్డర్ #{id} (₹{total}): *{status}*"],
  st_new: ["Received by the store", "స్టోర్‌కు అందింది"],
  st_accepted: ["Accepted by the store", "స్టోర్ అంగీకరించింది"],
  st_picking: ["Being packed", "ప్యాక్ చేస్తున్నారు"],
  st_packed: ["Packed", "ప్యాక్ అయింది"],
  st_out: ["Out for delivery", "డెలివరీకి బయలుదేరింది"],
  st_delivered: ["Delivered", "డెలివరీ అయింది"],
  st_cancelled: ["Cancelled", "రద్దయింది"],
  cancelBtn: ["Cancel this order", "ఆర్డర్ రద్దు"],
  cancelled: ["Order #{id} is cancelled.", "ఆర్డర్ #{id} రద్దయింది."],
  cannotCancel: ["Order #{id} can't be cancelled now. Please call {phone}.", "ఆర్డర్ #{id} ఇప్పుడు రద్దు చేయలేము. దయచేసి {phone} కి కాల్ చేయండి."],
  typeIt: ["Sorry, I can only read typed messages. Please type your list. For a person, call {phone}.", "క్షమించండి, నేను టైప్ చేసిన మెసేజ్‌లు మాత్రమే చదవగలను. మీ జాబితా టైప్ చేయండి. మాట్లాడాలంటే {phone} కి కాల్ చేయండి."],
  indiaOnly: ["Sorry, Pakkinti Basket takes orders only from Indian mobile numbers.", "క్షమించండి, పక్కింటి బాస్కెట్ భారతీయ మొబైల్ నంబర్ల నుండి మాత్రమే ఆర్డర్లు తీసుకుంటుంది."],
  askContact: ["Please share your phone number, so the rider can call you. Tap the button below.", "రైడర్ మీకు కాల్ చేయడానికి మీ ఫోన్ నంబర్ షేర్ చేయండి. కింది బటన్ నొక్కండి."],
  failed: ["Sorry, something went wrong. Send *status* to check your last order, or send your message again.", "క్షమించండి, ఏదో పొరపాటు జరిగింది. గత ఆర్డర్ చూడటానికి *status* అని పంపండి, లేదా మీ మెసేజ్ మళ్లీ పంపండి."],
} satisfies Record<string, [string, string]>;

export type TextKey = keyof typeof TEXT;

export function say(lang: WaChat["lang"], key: TextKey, vars: Vars = {}): string {
  let text: string = TEXT[key][lang === "te" ? 1 : 0];
  // No store number set yet: leave out the sentence that says to call it.
  if (vars.phone === "") text = text.replace(/[^.?!\n]*\{phone\}[^.\n]*\./g, "").trim();
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
