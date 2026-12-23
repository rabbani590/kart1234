import { SAMPLE_DATA } from "@/lib/sample-data";
import type { FaqSection } from "@/lib/types-extras";

// Not real: on the live site SUPPORT_PHONE stays blank, and every place that shows it hides it.
// The admin types the store's own numbers in Store settings.
export const SAMPLE_PHONE = "+91 80000 12345";
export const SUPPORT_PHONE = SAMPLE_DATA ? SAMPLE_PHONE : "";
/** Where customers reach the owner: on the Help page and every policy page (Basha, 2026-12-23). */
export const SUPPORT_EMAIL = SAMPLE_DATA ? "support@pakkintibasket.example" : "info@pakkintibasket.in";
/** The number in the policies. The Help page shows it until the admin types the store's own number. */
export const CONTACT_PHONE = SAMPLE_DATA ? SAMPLE_PHONE : "+91 73373 80079";
/** The number to show: blank instead of the invented one, which older saved settings may still hold. */
export const realPhone = (n: string) => (!SAMPLE_DATA && n.replace(/\D/g, "").endsWith("8000012345") ? "" : n.trim());

export const faqSections: FaqSection[] = [
  {
    id: "orders",
    title: "Orders and delivery",
    icon: "🛵",
    faqs: [
      { q: "How fast will my order arrive?", a: "Most orders in Vuyyuru reach you in 10 to 15 minutes. During rain or festivals it can take up to 30 minutes, and the app always shows a live estimate before you pay." },
      { q: "Where do you deliver?", a: "We currently deliver across Vuyyuru, Andhra Pradesh. Enter your address at checkout to confirm it's in range. More towns in Krishna district are coming soon." },
      { q: "Is there a delivery fee?", a: "Delivery is free on orders above ₹199. Below that we charge ₹25. Orders from local shops always have the ₹25 delivery charge. A platform fee of ₹4 applies to every order." },
      { q: "How do I order with neighbours?", a: "Open Order with neighbours, start a shared order and send the link on WhatsApp. Each home adds its own items and pays its own bill. When it closes, one rider brings everything and the delivery charge is split, so 2 homes pay ₹13 each and 5 homes pay ₹5 each. What you paid extra comes back the way you paid." },
      { q: "Can I schedule an order for later?", a: "Not yet. Every order is dispatched right away. Scheduled slots are on our roadmap." },
    ],
  },
  {
    id: "payments",
    title: "Payments and wallet",
    icon: "💳",
    faqs: [
      { q: "Which payment methods do you accept?", a: "UPI, credit and debit cards, netbanking, Pakkinti Wallet and cash on delivery." },
      { q: "What is Pakkinti Wallet?", a: "A prepaid balance in your Pakkinti Basket account. Refunds and cashback land there instantly, and you can top it up with UPI or cards for one-tap checkout." },
      { q: "My payment failed but money was deducted.", a: "Banks usually reverse failed payments within 5 to 7 working days. If it's been longer, contact us with your order ID and we'll chase it." },
    ],
  },
  {
    id: "returns",
    title: "Returns and refunds",
    icon: "↩️",
    faqs: [
      { q: "An item was damaged or missing.", a: "Report it from the order page within 48 hours with a photo. We refund it to your wallet or original payment method, no questions asked." },
      { q: "How long do refunds take?", a: "Wallet refunds are instant. Refunds to UPI or cards can take up to 10 working days, depending on your bank." },
      { q: "Can I cancel an order?", a: "You can cancel free of charge until the order is packed. After that it's already on its way to you. An order shared with neighbours can be cancelled until the shared order closes." },
    ],
  },
  {
    id: "account",
    title: "Account and offers",
    icon: "👤",
    faqs: [
      { q: "How do I apply a coupon?", a: "Copy a code from the Offers page and paste it in the coupon box at checkout. You can use one coupon per order, and each coupon only once." },
      { q: "How do I change my phone number?", a: "Contact support from the number registered on your account and we'll update it after a quick check." },
      { q: "How do I delete my account?", a: "Open the Delete account page from your account and confirm. Your data is erased at once, as described in our Privacy policy." },
    ],
  },
];
