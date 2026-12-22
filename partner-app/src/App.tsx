import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ApplyApp } from "./apply/ApplyApp";
import { LangProvider } from "./i18n";
import { ChangePassword, Login } from "./Login";
import { Stack } from "./nav";
import { RiderApp } from "./rider/RiderApp";
import { SessionProvider, useSession } from "./session";
import { StoreApp } from "./store/StoreApp";
import { c } from "./theme";

export default function App() {
  return (
    <SafeAreaProvider>
      <LangProvider>
        <SessionProvider>
          <StatusBar style="light" />
          <Screens />
        </SessionProvider>
      </LangProvider>
    </SafeAreaProvider>
  );
}

function Screens() {
  const { session } = useSession();
  if (session === undefined) return <View style={{ flex: 1, backgroundColor: c.green }} />;
  // A new login starts with an empty stack of screens.
  return (
    <Stack key={session ? session.role : "login"}>
      {!session ? <Login /> : session.mustChangePassword ? <ChangePassword first /> : session.role === "applicant" ? <ApplyApp /> : session.role === "rider" ? <RiderApp /> : <StoreApp />}
    </Stack>
  );
}
