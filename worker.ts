import { open } from "./store.ts";
import { request, Limited, parseIncidents, parseSummary } from "./adapter.ts";
import { sources, type Observation, type Incident } from "./model.ts";
const store = open();
async function collect({ name, url, target }: (typeof sources)[number]) {
  if (!store.claim(name, Date.now())) return;
  let s = store.read(name);
  let rows: Incident[] = [];
  function failure(e: unknown) {
    if (e instanceof Limited)
      store.db
        .prepare("UPDATE schedule SET due=? WHERE name=?")
        .run(e.until, name);
    console.warn(
      name,
      e instanceof Error ? e.message.slice(0, 180) : "unavailable",
    );
  }
  try {
    const result = parseSummary(
      name,
      await request(url + "/api/v2/summary.json"),
      Date.now(),
    );
    s = { ...result.service, observations: s.observations };
    rows = result.incidents;
    try {
      rows = [
        ...parseIncidents(name, await request(url + "/api/v2/incidents.json")),
        ...rows,
      ];
    } catch (e) {
      failure(e);
      s.historyFailed = true;
    }
  } catch (e) {
    failure(e);
    s.failed = true;
  }
  if (
    process.env.PROBES === "1" &&
    name !== "Dropbox" &&
    store.claim("probe:" + name, Date.now())
  ) {
    const time = Date.now();
    const code = await fetch(target, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    }).then(
      (r) => {
        if (r.status === 429) {
          const limit = new Limited(r.headers.get("retry-after"));
          store.db
            .prepare("UPDATE schedule SET due=? WHERE name=?")
            .run(Math.max(limit.until, Date.now() + 3600000), "probe:" + name);
        }
        return r.status;
      },
      () => 0,
    );
    const o: Observation = {
      time,
      ms: Date.now() - time,
      code,
      kind: "observation",
    };
    s.observations = [...s.observations.slice(-287), o];
  }
  store.save(s, rows);
  console.log(name, s.failed ? "stale" : s.state, rows.length);
}
async function run() {
  const queue = [...sources];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (queue.length) await collect(queue.shift()!);
    }),
  );
  if (!process.argv.includes("--once")) setTimeout(run, 15000);
}
await run();
