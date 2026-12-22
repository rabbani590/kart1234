import { reportProblem } from "@/lib/report-problem";

window.addEventListener("error", (e) => {
  // Other sites' scripts and add-ons have their own address.
  if (e.error && (!e.filename || e.filename.startsWith(location.origin))) reportProblem(e.error, e.filename);
});
window.addEventListener("unhandledrejection", (e) => reportProblem(e.reason));
