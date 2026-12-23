import { router, useLocalSearchParams, type Href } from "expo-router";
import { PhoneLogin } from "@/components/phone-login";
import { goBack } from "@/components/ui";

export default function Login() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  return <PhoneLogin next={next} onDone={() => (next ? router.replace(next as Href) : goBack())} onGoogle={openReturn} />;
}

/** iPhones hand the address back instead of opening the /google screen. Android opens it by itself. */
export function openReturn(url: string) {
  if (process.env.EXPO_OS === "ios") router.replace(`/google${url.slice(url.indexOf("?"))}` as Href);
}
