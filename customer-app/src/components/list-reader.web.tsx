// The browser version of list-reader.tsx: the same reader page in a hidden frame.
import { useEffect, useRef } from "react";
import { LIST_READER } from "@/lib/list-reader";
import type { ReaderMessage, ReaderProps } from "./list-reader.types";

export function ListReader({ job, onMessage }: ReaderProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const tell = useRef(onMessage);
  tell.current = onMessage;
  useEffect(() => {
    const listen = (e: MessageEvent<{ kartList?: ReaderMessage }>) => {
      const w = frame.current?.contentWindow as (Window & { readKartList?: (photo: string, langs: string[]) => void }) | null;
      if (!w || e.source !== w || !e.data?.kartList) return;
      if (e.data.kartList.ready) w.readKartList?.(job.photo, job.langs);
      else tell.current(e.data.kartList);
    };
    window.addEventListener("message", listen);
    if (frame.current) frame.current.srcdoc = LIST_READER; // only now, so its first message is heard
    return () => window.removeEventListener("message", listen);
  }, [job]);
  return <iframe ref={frame} title="List reader" style={{ display: "none" }} />;
}
