import { useState, useEffect } from "react";
import { sources, empty, type Snapshot } from "./model";
const seed: Snapshot = {
  services: sources.map((s) => empty(s.name)),
  incidents: [],
};
export function useSnapshot(demo: boolean) {
  const [data, setData] = useState(seed),
    [now, tick] = useState(Date.now),
    [offline, fail] = useState(false),
    [loading, busy] = useState(true);
  const [refresh, reload] = useState(0);
  useEffect(() => {
    if (demo) return;
    let alive = true,
      pending = false;
    async function load() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const res = await fetch("/api/snapshot", {
          signal: AbortSignal.timeout(12000),
        });
        if (!res.ok) throw Error();
        const next = await res.json();
        if (
          !Array.isArray(next.services) ||
          !Array.isArray(next.incidents) ||
          next.services.length !== sources.length ||
          !sources.every(
            (s, i) =>
              next.services[i]?.name === s.name &&
              next.services[i].kind === "provider",
          ) ||
          next.incidents.some((i: { kind: string }) => i.kind !== "provider")
        )
          throw Error();
        if (alive) {
          setData(next);
          fail(false);
        }
      } catch {
        if (alive) fail(true);
      } finally {
        pending = false;
        if (alive) busy(false);
      }
    }
    load();
    const id = setInterval(load, 30000);
    const timer = setInterval(() => {
      if (!document.hidden) tick(Date.now());
    }, 1000);
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      clearInterval(id);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [refresh]);
  return {
    data,
    now,
    offline,
    loading,
    refreshSnapshot: () => {
      busy(true);
      reload(refresh + 1);
    },
  };
}
