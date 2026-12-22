// Listening (speech to text) and reading aloud, in Telugu or English, with the phone's own voice services.
import * as Speech from "expo-speech";
import { ExpoSpeechRecognitionModule as Recognition, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { useCallback, useEffect, useRef, useState } from "react";

export type SpeechLang = "te-IN" | "en-IN";

export const canListen = () => {
  try {
    return Recognition.isRecognitionAvailable();
  } catch {
    return false;
  }
};

// One microphone, but several screens can be open under each other: only the one that started it listens.
let owner: symbol | null = null;

/** Tap-to-speak. `onHeard` gets the finished sentence; `heard` is what was understood so far. */
export function useListen(lang: SpeechLang, onHeard: (text: string) => void) {
  const me = useRef(Symbol("listener")).current;
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [error, setError] = useState("");

  useSpeechRecognitionEvent("result", (e) => {
    if (owner !== me) return;
    const text = e.results[0]?.transcript ?? "";
    setHeard(text);
    if (e.isFinal && text.trim()) onHeard(text.trim());
  });
  useSpeechRecognitionEvent("error", (e) => {
    if (owner !== me) return;
    setListening(false);
    if (e.error === "aborted") return;
    setError(
      e.error === "not-allowed" || e.error === "service-not-allowed" ? "Allow the microphone for Pakkinti Basket in your phone's settings to order by voice."
        : e.error === "no-speech" || e.error === "speech-timeout" ? "I didn't hear anything. Tap the mic and speak."
          : "Voice isn't working right now. Please type your order below.",
    );
  });
  useSpeechRecognitionEvent("end", () => {
    if (owner === me) setListening(false);
  });
  useEffect(() => () => {
    if (owner !== me) return;
    owner = null;
    Recognition.abort();
  }, [me]);

  const toggle = useCallback(async () => {
    if (listening) return Recognition.stop();
    setError("");
    setHeard("");
    try {
      const allowed = await Recognition.requestPermissionsAsync();
      if (!allowed.granted) return setError("Allow the microphone for Pakkinti Basket in your phone's settings to order by voice.");
      void Speech.stop();
      owner = me;
      setListening(true);
      Recognition.start({ lang, interimResults: true, continuous: false, maxAlternatives: 1 });
    } catch {
      setListening(false);
      setError("Voice isn't working right now. Please type your order below.");
    }
  }, [lang, listening, me]);

  return { listening, heard, setHeard, error, setError, toggle };
}

/** Reads a short sentence aloud. Quiet in Telugu when the phone has no Telugu voice, rather than mangling it. */
export async function say(text: string, lang: SpeechLang) {
  try {
    if (lang === "te-IN") {
      const voices = await Speech.getAvailableVoicesAsync();
      if (!voices.some((v) => v.language.toLowerCase().startsWith("te"))) return;
    }
    await Speech.stop();
    Speech.speak(text, { language: lang, rate: 0.95 });
  } catch {
    // No voice on this phone.
  }
}
