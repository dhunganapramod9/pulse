import test from "node:test";
import assert from "node:assert/strict";
import {
  parseSummary,
  Limited,
  normalize,
  parseIncidents,
} from "../adapter.ts";
import { open } from "../store.ts";
import {
  known,
  simulation,
  scenario,
  conflict,
  stale,
  phase,
} from "../model.ts";
const at = Date.now();
const normal = {
  components: [],
  status: { indicator: "none", description: "All systems operational" },
  incidents: [],
};
const event = {
  id: "ab",
  name: "Delivery delays",
  status: "investigating",
  incident_updates: [
    {
      id: "u",
      created_at: "2026-01-01T10:00:00Z",
      body: "<b>Investigating</b>",
      status: "investigating",
    },
  ],
};
const active = {
  ...normal,
  status: { indicator: "major", description: "Partial disruption" },
  incidents: [event, event],
};
test("normalization preserves original data and rejects missing fields", () => {
  const { service, incidents } = parseSummary("GitHub", active, at);
  assert.equal(service.raw, "major");
  assert.equal(service.state, "partial");
  assert.equal(incidents[0].updates[0].body, "<b>Investigating</b>");
  assert.deepEqual(incidents[0].updates[0].components, []);
  assert.equal(normalize("maintenance"), "maintenance");
  assert.equal(normalize("bad"), "unknown");
  assert.equal(normalize("critical"), "major");
  assert.throws(() => parseSummary("GitHub", {}, at));
  assert.throws(() =>
    parseIncidents("GitHub", {
      incidents: [{ ...event, incident_updates: [{}] }],
    }),
  );
});
test("collection lock, deduplication and recovery", () => {
  const db = open(":memory:");
  assert.ok(db.claim("GitHub", at));
  assert.ok(!db.claim("GitHub", at));
  assert.ok(db.claim("GitHub", at + 300000));
  const { service, incidents } = parseSummary("GitHub", active, at);
  assert.equal(service.active.length, 1);
  assert.throws(() => db.save(service, [scenario]));
  db.save(service, incidents);
  db.save(service, incidents);
  const recovered = parseSummary("GitHub", normal, at + 1).service;
  db.save(recovered, []);
  assert.equal(db.snapshot().incidents.length, 1);
  assert.equal(db.read("GitHub").state, "operational");
  assert.deepEqual(db.read("GitHub").active, []);
  db.db.close();
});
test("failed and old readings lose freshness without losing evidence", () => {
  const { service } = parseSummary("GitHub", normal, at);
  assert.equal(stale(service, at), false);
  assert.ok(stale(service, at + 660001));
  assert.ok(stale({ ...service, failed: true }, at));
  service.observations.push({
    kind: "observation",
    code: 503,
    time: at,
    ms: 100,
  });
  assert.ok(conflict(service, at));
  assert.equal(service.state, "operational");
});
test("rate limit respects server delay", () => {
  assert.ok(new Limited("900").until >= at + 900000);
  assert.ok(new Limited(null).until >= at + 300000);
});
test("simulation timeline never includes future updates or provider incidents", () => {
  const start = scenario.updates[0].time;
  assert.equal(known(scenario, start - 1).length, 0);
  assert.equal(simulation(start).incidents.length, 0);
  for (const [seconds, state] of [
    [0, "operational"],
    [3, "degraded"],
    [6, "partial"],
    [10, "degraded"],
    [13, "operational"],
  ] as const) {
    const time = start + seconds * 60000;
    const snap = simulation(time);
    assert.equal(snap.services[2].state, state);
    assert.ok(snap.services.every((s) => s.kind === "simulation"));
    assert.ok(
      snap.incidents.every(
        (i) =>
          i.kind === "simulation" && i.updates.every((u) => u.time <= time),
      ),
    );
  }
  assert.equal(phase(scenario.updates[2]), "partial");
  assert.equal(phase(scenario.updates[4]), "operational");
});
test("429 defers a feed without a retry storm", async (context) => {
  const { request } = await import("../adapter.ts");
  const call = context.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(null, { status: 429, headers: { "retry-after": "1200" } }),
  );
  await assert.rejects(
    request("https://example.invalid/"),
    (e) => e instanceof Limited && e.until >= at + 1200000,
  );
  assert.equal(call.mock.callCount(), 1);
});
test("duplicate updates collapse in chronological order", () => {
  const first = event.incident_updates[0];
  const last = {
    ...first,
    id: "last",
    created_at: "2026-01-02T12:00:00Z",
    status: "resolved",
  };
  const [i] = parseIncidents("GitHub", {
    incidents: [{ ...event, incident_updates: [last, first, first] }],
  });
  assert.deepEqual(
    i.updates.map((u) => u.id),
    ["u", "last"],
  );
  assert.deepEqual(
    known(i, Date.parse(last.created_at) - 1).map((u) => u.id),
    ["u"],
  );
});
