import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/content/LegalPage";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Pakkinti Basket collects to deliver your groceries, how it is used, and how to have it deleted.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="23 December 2026"
      intro="We collect only what we need to deliver your groceries, and we never sell your data."
      sections={[
        { heading: "What we collect", body: ["Your name, phone number, email address if you give it, delivery addresses, order history and payment status. With your permission, your location to find the nearest store. The place of your house on the map, if you mark it.", "If you log in with Google, Google gives us your name, email address and an account number, so we know it is you next time. We never see your Google password, and we cannot read your Gmail.", "If you create a password, we keep it only in a scrambled form that nobody can read."] },
        { heading: "Camera, photos and microphone", body: ["We use these only when you choose to, and your phone asks you first.", "Shopping list photos are read on your own phone and are not sent to us. Photos you add to a complaint or a refund request are sent to us, and only you and the store team can open them.", "When you order by voice, your phone's or browser's own speech service, such as Google's or Apple's, turns your speech into text. We use the text to find your items, and we do not record or keep your voice."] },
        { heading: "How we use it", body: ["To take and deliver orders, handle refunds and support, prevent fraud, and, if you opt in, send offers."] },
        { heading: "Who we share it with", body: ["Delivery partners see your name, address, phone number and the place you marked on the map for the order they carry. You see the delivery partner's location only while your order is on the way. The map pictures come from OpenFreeMap, which sees which part of the map your phone opens, but not your name, address or order. Online payments are handled by Cashfree Payments. We give it your phone number and the amount. You type your card, UPI or bank details on its page, and we never see or store them. If you ask for a login code by SMS, the company that sends it gets your phone number. If you give us your email address, Brevo, the company that sends our emails, gets it with your receipts and login codes. If you turn on alerts in our app, Google Firebase brings them to your phone: it gets an address for your phone and the text of the alert, such as your order number. We share nothing else unless the law requires it."] },
        { heading: "How long we keep it", body: ["As long as your account is active. When you delete it, your name, phone number, email, addresses, wallet, khata, regular list, notifications, password and Google login are erased at once.", "The store keeps its records of past orders (items, amounts and dates) for its accounts, without your name, phone number or address.", "Safety copies (backups) made before you deleted your account can still hold your details. They are kept private and erased after about two months."] },
        { heading: "Stores, restaurants and riders", body: ["When you register to sell or deliver with us, we collect your name, phone number, photos of your identity proof and licences, and your UPI ID or bank account. We use them only to check your registration and to pay you.", "Only you and our admin can see your papers and bank details. A shop's name, address, phone, licence number, logo and photo are shown to customers after approval, and a rider's name and phone number to the customer whose order they carry.", "Riders: the Pakkinti Basket Partner app collects your location from the time you pick up an order until you deliver it, even when the app is closed or not in use, such as while you follow Google Maps. The customer sees it on the map until you deliver, and our admin sees it too. We keep only your last position, not where you have been. You can deliver without sharing it.", "The Partner app uses the camera and your photos only when you add a picture. When you run your store by voice, your phone's own speech service turns your speech into text. We do not record or keep your voice.", "You can delete your registration in the Partner app until it is approved. A form that was not sent is deleted after 14 days. After approval, ask for your account to be deleted in the Partner app: Profile for riders, More for stores. We settle the money with you, then delete your login, name, phone number, papers and bank details within 30 days. Records of past orders and payments stay without your personal details. Backups can still hold them for about two months."] },
        { heading: "Your choices", body: ["You can view and update your details in your account, and turn off marketing messages.", "You can delete your account yourself at any time, in the app or on this website, without asking us.", <Link key="delete" href="/delete-account" className="font-bold text-kart-green-dark hover:underline">Delete your Pakkinti Basket account</Link>] },
      ]}
    />
  );
}
