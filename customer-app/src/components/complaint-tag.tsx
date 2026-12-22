import { View } from "react-native";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import { COMPLAINT_STATUS_LABEL, type ComplaintStatus } from "@/lib/website";
import { Txt } from "./ui";

const TONE: Record<ComplaintStatus, [string, string]> = { open: [C.amberSoft, C.amber], answered: [C.mint2, C.greenDark], closed: [C.offwhite, C.muted] };

export function ComplaintTag({ status }: { status: ComplaintStatus }) {
  const t = useT();
  const [bg, fg] = TONE[status];
  return <View style={{ alignSelf: "flex-start", backgroundColor: bg, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 }}><Txt size={12} bold color={fg}>{t(COMPLAINT_STATUS_LABEL[status])}</Txt></View>;
}
