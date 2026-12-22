// Listening (speech to text) and reading aloud with the phone's own voice services. Both are free.
import * as Speech from "expo-speech";
import { ExpoSpeechRecognitionModule as Recognition, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { useCallback, useEffect, useState } from "react";

export type SpeechLang = "en-IN" | "te-IN";

export const canListen = () => {
  try {
    return Recognition.isRecognitionAvailable();
  } catch {
    return false;
  }
};

/**
 * Tap to speak. `onHeard` gets the finished sentence as the phone's best guesses, best first.
 * `hints` are words the phone should expect, such as the names of the store's items.
 */
export function useListen(lang: SpeechLang, hints: string[], onHeard: (texts: string[]) => void) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [error, setError] = useState("");

  useSpeechRecognitionEvent("result", (e) => {
    const texts = [...new Set(e.results.map((r) => r.transcript.trim()).filter(Boolean))];
    if (texts[0]) setHeard(texts[0]);
    if (e.isFinal && texts.length) onHeard(texts);
  });
  useSpeechRecognitionEvent("error", (e) => {
    setListening(false);
    if (e.error === "aborted") return;
    setError(
      e.error === "not-allowed" || e.error === "service-not-allowed" ? "Allow the microphone for Pakkinti Basket Partner in your phone's settings, or type below."
        : e.error === "no-speech" || e.error === "speech-timeout" ? "I didn't hear anything. Tap the mic and speak."
          : e.error === "language-not-supported" ? "This phone can't listen in this language. Choose English, or type below."
            : "Voice isn't working right now. Please type below.",
    );
  });
  useSpeechRecognitionEvent("end", () => setListening(false));
  useEffect(() => () => {
    try {
      Recognition.abort();
      void Speech.stop();
    } catch {
      // Nothing was running.
    }
  }, []);

  const toggle = useCallback(async () => {
    if (listening) return Recognition.stop();
    setError("");
    setHeard("");
    try {
      const allowed = await Recognition.requestPermissionsAsync();
      if (!allowed.granted) return setError("Allow the microphone for Pakkinti Basket Partner in your phone's settings, or type below.");
      await Speech.stop(); // or it would hear itself
      setListening(true);
      Recognition.start({ lang, interimResults: true, continuous: false, maxAlternatives: 4, contextualStrings: hints });
    } catch {
      setListening(false);
      setError("Voice isn't working right now. Please type below.");
    }
  }, [lang, listening, hints]);

  return { listening, heard, setHeard, error, setError, toggle };
}

/** Reads a sentence aloud, the way it is said: "₹40" as "40 rupees", an order number digit by digit. */
export async function say(text: string) {
  const spoken = text
    .replace(/₹([\d,]+)/g, (_, n: string) => `${n.replace(/,/g, "")} rupees`)
    .replace(/#(\S*\d)/g, (_, id: string) => id.replace(/\D/g, "").slice(-4).split("").join(" "))
    .replace(/→/g, " to ");
  try {
    await Speech.stop();
    Speech.speak(spoken, { language: "en-IN", rate: 0.95 });
  } catch {
    // No voice on this phone.
  }
}
export const hush = () => void Speech.stop().catch(() => {});
