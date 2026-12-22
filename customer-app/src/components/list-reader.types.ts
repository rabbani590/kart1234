export type ReaderJob = { photo: string; langs: ("eng" | "tel")[] }; // photo: base64, without the "data:" part
export type ReaderMessage = { ready?: true; progress?: { stage: "loading" | "reading"; pct: number }; text?: string; failed?: string };
export type ReaderProps = { job: ReaderJob; onMessage: (m: ReaderMessage) => void };
