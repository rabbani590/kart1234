"use client";

import { useEffect } from "react";
import { reportProblem } from "@/lib/report-problem";

// The last safety net: the whole layout broke, so there are no styles or language setting here.
export default function GlobalError({ error }: { error: Error }) {
  useEffect(() => reportProblem(error), [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "80px 20px" }}>
        <title>Pakkinti Basket</title>
        <h1>Something went wrong</h1>
        <p>Your cart is safe. Please try again.</p>
        <p lang="te">ఏదో తప్పు జరిగింది. మీ కార్ట్ అలాగే ఉంది. మళ్లీ ప్రయత్నించండి.</p>
        <button type="button" onClick={() => location.reload()} style={{ padding: "12px 20px", fontSize: 16, fontWeight: 700, background: "#0E9F4F", color: "#fff", border: 0, borderRadius: 12 }}>
          Try again
        </button>
      </body>
    </html>
  );
}
