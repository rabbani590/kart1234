import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { FlatList, ScrollView, View } from "react-native";
import { CartBar } from "@/components/product";
import { KitCard } from "@/components/recipes";
import { Chip, Header } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { COLLECTIONS, KITS } from "@/lib/recipes";
import { C } from "@/lib/theme";

export default function Recipes() {
  const t = useT();
  const params = useLocalSearchParams<{ c?: string }>();
  const [c, setC] = useState(params.c ?? "");
  const kits = c ? KITS.filter((k) => k.collection === c) : KITS;
  return (
    <View style={{ flex: 1, backgroundColor: C.offwhite }}>
      <Header title={t("Recipes")} sub={t("Ready recipe kits: every ingredient in one tap")} />
      <View style={{ backgroundColor: C.white }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 14 }}>
          <Chip title={t("All")} on={!c} onPress={() => setC("")} />
          {COLLECTIONS.map((x) => <Chip key={x.id} title={`${x.icon} ${t(x.name)}`} on={c === x.id} onPress={() => setC(x.id)} />)}
        </ScrollView>
      </View>
      <FlatList
        key={c}
        data={kits}
        numColumns={2}
        keyExtractor={(k) => k.slug}
        columnWrapperStyle={{ gap: 10 }}
        contentContainerStyle={{ gap: 10, padding: 14, paddingBottom: 110 }}
        renderItem={({ item, index }) => (
          <>
            <KitCard kit={item} />
            {index === kits.length - 1 && index % 2 === 0 && <View style={{ flex: 1 }} />}
          </>
        )}
      />
      <CartBar />
    </View>
  );
}
