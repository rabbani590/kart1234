// Looks at the live site every few minutes (.github/workflows/site-watch.yml) and opens an issue
// on GitHub when something is wrong. GitHub emails the person it is assigned to. The issue is
// closed by itself when all is well again. This repo is public: an issue never holds details.
const SITE = process.env.SITE || "https://www.pakkintibasket.in";
const REPO = process.env.GITHUB_REPOSITORY;
const API = process.env.GITHUB_API_URL || "https://api.github.com";
const OWNER = process.env.ALERT_TO || REPO.split("/")[0];
const LABEL = "site-alert";
const TRIES = 3;
const WAIT_MS = Number(process.env.WAIT_MS || 20_000);

async function look(path) {
  let why = "";
  for (let i = 0; i < TRIES; i++) {
    if (i) await new Promise((r) => setTimeout(r, WAIT_MS));
    try {
      const res = await fetch(SITE + path, { signal: AbortSignal.timeout(20_000), headers: { "user-agent": "site-watch" } });
      if (res.ok) return { ok: true, res };
      if (res.status === 503 && path === "/api/health") return { ok: false, why: "the database does not answer", database: true };
      why = `it answers with error ${res.status}`;
    } catch (e) {
      why = e.name === "TimeoutError" ? "it does not answer in 20 seconds" : "it can't be reached";
    }
  }
  return { ok: false, why };
}

async function github(method, path, body) {
  const res = await fetch(`${API}/repos/${REPO}${path}`, {
    method,
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`GitHub ${method} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

/** kind -> text of the alert, or null when that part is fine. */
async function findAlerts() {
  const [home, health] = await Promise.all([look("/"), look("/api/health")]);
  const down = [!home.ok && `The home page is not working: ${home.why}.`, !health.ok && !health.database && `The server is not working: ${health.why}.`].filter(Boolean);
  const alerts = {
    "The website is not working": down.length ? `${down.join("\n")}\n\nIs Vercel showing a failed deployment? Look at https://vercel.com/dashboard` : null,
    "The database is not answering": health.database ? "Customers can open the site but can't log in or order.\n\nOpen https://supabase.com/dashboard. If the project says it is paused, press **Resume project**." : null,
  };
  // Without an answer from the server there is no news about the rest, so those alerts stay as they are.
  if (health.ok) {
    const h = await health.res.json();
    alerts["Something went wrong on the website"] = h.problems ? `The server noted ${h.problems === 1 ? "a problem" : `${h.problems} different problems`} in the last day.\n\nSee what it was: ${SITE}/admin/health` : null;
    alerts["The nightly backup did not arrive"] = h.backup === "late" ? `There has been no safe copy of the shop's data for 2 days.\n\nWhat to do: ${SITE}/admin/health` : null;
  }
  return alerts;
}

const alerts = await findAlerts();
const seen = (await github("GET", `/issues?labels=${LABEL}&state=all&per_page=100`)).filter((i) => !i.pull_request);

if (!seen.length) {
  const i = await github("POST", "/issues", {
    title: "Website alerts are on (this is a test)",
    body: `@${OWNER} this is how an alert looks. You get an email like this when the website or its database stops working, when the server has a problem, or when a nightly backup is missing.\n\nNothing is wrong now.`,
    labels: [LABEL],
    assignees: [OWNER],
  });
  await github("PATCH", `/issues/${i.number}`, { state: "closed" });
  console.log("Sent the test alert.");
}
for (const [title, text] of Object.entries(alerts)) {
  const open = seen.find((i) => i.state === "open" && i.title === title);
  if (text && !open) {
    await github("POST", "/issues", { title, body: `@${OWNER}\n\n${text}\n\nThis alert closes by itself when all is well again.`, labels: [LABEL], assignees: [OWNER] });
    console.log(`Alert: ${title}`);
  } else if (!text && open) {
    await github("POST", `/issues/${open.number}/comments`, { body: "All is well again." });
    await github("PATCH", `/issues/${open.number}`, { state: "closed" });
    console.log(`Over: ${title}`);
  } else console.log(`${text ? "Still going on" : "Fine"}: ${title}`);
}
