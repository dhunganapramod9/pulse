import { z } from "zod";
import type { Health, Incident, Service } from "./model.ts";
import { empty } from "./model.ts";
const health: Record<string, Health> = {
  none: "operational",
  minor: "degraded",
  major: "partial",
  critical: "major",
  maintenance: "maintenance",
  operational: "operational",
  degraded_performance: "degraded",
  partial_outage: "partial",
  major_outage: "major",
  under_maintenance: "maintenance",
};
export function normalize(raw: string) {
  return Object.hasOwn(health, raw) ? health[raw] : "unknown";
}
const text = z.string().trim().min(1).max(20000);
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const update = z.object({
  id,
  created_at: z.iso.datetime({ offset: true }),
  status: text,
  body: text,
  affected_components: z
    .array(z.object({ name: text, new_status: text.nullish() }))
    .nullish(),
});
const incident = z.object({
  id,
  name: text,
  status: text,
  impact: text.nullish(),
  incident_updates: z.array(update).min(1),
  components: z.array(z.object({ name: text })).nullish(),
});
const feed = z.object({ incidents: z.array(incident).max(150) });
const summary = feed.extend({
  status: z.object({ indicator: text, description: text }),
  components: z.array(z.object({ name: text, status: text })).max(1500),
});
const component = (name: string, raw: string) => ({
  name,
  raw,
  state: normalize(raw),
});
function unique<T extends { id: string }>(rows: T[]) {
  return [...new Map(rows.map((r) => [r.id, r])).values()];
}
export function parseIncidents(service: string, input: unknown): Incident[] {
  return unique(
    feed.parse(input).incidents.map((i) => ({
      kind: "provider" as const,
      id: service + "-" + i.id,
      service,
      title: i.name,
      status: i.status,
      impact: i.impact ?? "unknown",
      scope: i.components?.map((c) => c.name) ?? [],
      updates: unique(
        i.incident_updates.map((u) => ({
          id: u.id,
          time: Date.parse(u.created_at),
          body: u.body,
          status: u.status,
          components: (u.affected_components ?? []).map((c) =>
            component(c.name, c.new_status ?? "unknown"),
          ),
        })),
      ).sort((a, b) => a.time - b.time),
    })),
  );
}
export function parseSummary(name: string, input: unknown, at: number) {
  const d = summary.parse(input),
    incidents = parseIncidents(name, input);
  const service: Service = {
    ...empty(name),
    at,
    raw: d.status.indicator,
    state: normalize(d.status.indicator),
    description: d.status.description,
    components: d.components.map((c) => component(c.name, c.status)),
    active: incidents.map((i) => i.id),
  };
  return { service, incidents };
}
export class Limited extends Error {
  until: number;
  constructor(value: string | null) {
    super("Rate limited");
    this.until = Math.max(
      Date.now() + 300000,
      (value && Number.isNaN(+value)
        ? Date.parse(value)
        : Date.now() + Number(value) * 1000) || 0,
    );
  }
}
export async function request(url: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, {
        signal: AbortSignal.timeout(8000),
        redirect: "error",
      });
      if (r.status === 429) throw new Limited(r.headers.get("retry-after"));
      if (!r.ok || !r.body) throw Error("Feed unavailable");
      const chunks = [];
      let size = 0;
      for await (const chunk of r.body) {
        size += chunk.length;
        if (size > 3000000) throw Error("Size limit");
        chunks.push(chunk);
      }
      return JSON.parse(Buffer.concat(chunks).toString());
    } catch (e) {
      if (e instanceof Limited || attempt) throw e;
      await new Promise((r) => setTimeout(r, 900 + Math.random() * 1200));
    }
  }
}
