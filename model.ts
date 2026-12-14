export const sources = [
  ["GitHub", "www.githubstatus.com", "https://github.com"],
  ["OpenAI", "status.openai.com", "https://openai.com"],
  ["Cloudflare", "www.cloudflarestatus.com", "https://www.cloudflare.com"],
  ["Discord", "discordstatus.com", "https://discord.com"],
  ["Vercel", "www.vercel-status.com", "https://vercel.com"],
  ["Reddit", "www.redditstatus.com", "https://www.reddit.com"],
  ["Dropbox", "status.dropbox.com", "https://www.dropbox.com"],
  ["DigitalOcean", "status.digitalocean.com", "https://www.digitalocean.com"],
].map(([name, host, target]) => ({ name, url: "https://" + host, target }));
export const labels = {
  operational: "Operational",
  degraded: "Degraded",
  partial: "Partial outage",
  major: "Major outage",
  maintenance: "Maintenance",
  unknown: "Unknown",
};
export type Health = keyof typeof labels;
export type Component = { name: string; raw: string; state: Health };
export type Update = {
  id: string;
  time: number;
  body: string;
  status: string;
  components: Component[];
};
export type Incident = {
  id: string;
  service: string;
  title: string;
  impact: string;
  status: string;
  updates: Update[];
  scope: string[];
  kind: "provider" | "simulation";
};
export type Observation = {
  time: number;
  ms: number;
  code: number;
  kind: "observation";
};
export type Service = Component & {
  description: string;
  components: Component[];
  active: string[];
  at: number;
  failed?: boolean;
  historyFailed?: boolean;
  observations: Observation[];
  kind: Incident["kind"];
};
export type Snapshot = { services: Service[]; incidents: Incident[] };
export const empty = (name: string): Service => ({
  name,
  raw: "",
  description: "",
  state: "unknown",
  active: [],
  components: [],
  at: 0,
  observations: [],
  kind: "provider",
});
export function stale(s: Service, now: number) {
  return s.kind === "provider" && (!s.at || s.failed || now - s.at > 660000);
}
export function conflict(s: Service, now: number) {
  const o = s.observations.at(-1);
  return (
    !stale(s, now) &&
    s.state === "operational" &&
    o &&
    now - o.time < 660000 &&
    (!o.code || o.code >= 500)
  );
}
export function known(i: Incident, t: number) {
  return i.updates.filter((u) => u.time <= t);
}
export function phase(u?: Update): Health {
  if (!u) return "unknown";
  if (["resolved", "completed", "postmortem"].includes(u.status))
    return "operational";
  if (["scheduled", "in_progress", "verifying"].includes(u.status))
    return "maintenance";
  return (
    (["major", "partial", "degraded"] as const).find((state) =>
      u.components.some((c) => c.state === state),
    ) ?? "unknown"
  );
}
export const scenario: Incident = {
  kind: "simulation",
  id: "demo",
  service: "Cloudflare",
  title: "Edge request errors in Western Europe",
  status: "resolved",
  impact: "major",
  scope: [],
  updates: [
    [0, "baseline", "Edge requests are completing normally.", "operational"],
    [
      3,
      "investigating",
      "Elevated error rates detected at the London edge.",
      "degraded_performance",
    ],
    [
      6,
      "identified",
      "Routing failure isolated. London and Paris are dropping requests.",
      "partial_outage",
    ],
    [
      10,
      "monitoring",
      "Traffic rerouted. Error rates are falling.",
      "degraded_performance",
    ],
    [
      13,
      "resolved",
      "Normal routing restored. Both locations have recovered.",
      "operational",
    ],
  ].map(([sec, status, body, raw]) => ({
    id: String(sec),
    time: Date.UTC(2026, 0, 8, 12, Number(sec)),
    status: String(status),
    body: String(body),
    components: ["London, UK - (LHR)", "Paris, France - (CDG)"].map(
      (name, j) => ({
        name,
        raw: j && sec === 3 ? "operational" : String(raw),
        state:
          raw === "operational" || (j && sec === 3)
            ? "operational"
            : raw === "partial_outage"
              ? "partial"
              : "degraded",
      }),
    ),
  })),
};
export function simulation(t: number): Snapshot {
  const updates = known(scenario, t),
    u = updates.at(-1)!,
    state = u.components[0].state;
  return {
    incidents:
      updates.length > 1 ? [{ ...scenario, status: u.status, updates }] : [],
    services: sources.map(({ name }) => {
      const main = name === scenario.service;
      return {
        ...empty(name),
        kind: "simulation",
        at: t,
        raw: main ? u.components[0].raw : "operational",
        state: main ? state : "operational",
        components: main ? u.components : [],
        active: main && state !== "operational" ? ["demo"] : [],
      };
    }),
  };
}
