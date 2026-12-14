import { useEffect, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Radio,
  History,
  Layers,
  Clock3,
  Play,
  RefreshCw,
  Search,
  ChevronRight,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowRight,
  Info,
  TriangleAlert,
  ArrowLeft,
} from "lucide-react";
import {
  sources,
  labels,
  simulation,
  scenario,
  known,
  phase,
  empty,
  stale,
  conflict,
  type Incident,
  type Health,
} from "./model";
import Share from "./Share";
import "@fontsource-variable/inter/index.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./style.css";

const demo = location.pathname === "/demo";
const query = new URLSearchParams(location.search);
import {
  Logo,
  Modal,
  clock,
  stamp,
  Status,
  Pulse,
  observations,
  MapBoundary,
} from "./Display";
import { useSnapshot } from "./useSnapshot";
import Timeline from "./Timeline";
const Globe = lazy(() => import("./Globe"));
function App() {
  const { data, now, offline, loading, refreshSnapshot } = useSnapshot(demo);

  const [page, nav] = useState(
      !demo &&
        !query.get("incident") &&
        ["Coverage", "Incidents"].includes(query.get("page") || "")
        ? query.get("page")!
        : "Observatory",
    ),
    [selected, select] = useState(""),
    [search, find] = useState(""),
    [filter, setFilter] = useState("");
  const [replay, setReplay] = useState(
      demo ? "demo" : query.get("incident") || "",
    ),
    [pos, seek] = useState(
      Number.isSafeInteger(Number(query.get("at")))
        ? Number(query.get("at"))
        : 0,
    );
  const [playing, play] = useState(demo && !pos),
    [speed, rate] = useState(1),
    [sharing, share] = useState(false);
  const [city, focusCity] = useState("");
  const incident = demo
    ? scenario
    : data.incidents.find((i) => i.id === replay);
  const start = incident?.updates[0].time ?? 0,
    end = demo
      ? start + 900000
      : Math.max(start + 1000, incident?.updates.at(-1)?.time ?? 0);
  const t = Math.min(end, Math.max(start, pos || start));
  useEffect(() => {
    if (!playing || !incident) return;
    let previous = performance.now();
    const reset = () => {
      previous = performance.now();
    };
    document.addEventListener("visibilitychange", reset);
    const timer = setInterval(() => {
      const n = performance.now(),
        delta = n - previous;
      previous = n;
      if (!document.hidden)
        seek((p) =>
          Math.min(
            end,
            Math.max(start, p) + ((end - start) * delta * speed) / 15000,
          ),
        );
    }, 80);
    return () => {
      document.removeEventListener("visibilitychange", reset);
      clearInterval(timer);
    };
  }, [playing, !!incident, start, end, speed]);
  useEffect(() => {
    if (t >= end) play(false);
  }, [t, end]);
  const updates = incident ? known(incident, t) : [],
    latest = updates.at(-1);
  const snapshot = demo ? simulation(t) : data;
  const services = snapshot.services.map((s) =>
    stale(s, now) || offline ? { ...s, state: "unknown" as const } : s,
  );
  const active = snapshot.incidents.filter((i) =>
    services.some((s) => s.active.includes(i.id)),
  );
  const service = services.find((s) => s.name === selected);
  const cf = services.find((s) => s.name === "Cloudflare")!;
  const historical = !!incident && !demo;
  const src = sources.find((s) => s.name === (selected || incident?.service));
  const last = Math.max(...services.map((s) => s.at));
  const list = services.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) &&
      (!filter || s.state === filter),
  );
  function follow(i: Incident) {
    focusCity("");
    select("");
    setReplay(i.id);
    seek(i.updates[0].time);
    play(false);
    rate(1);
    nav("Observatory");
    history.replaceState(null, "", "/?incident=" + i.id);
    window.scrollTo(0, 0);
  }
  function go(p: string) {
    if (demo) {
      location.href = p === "Observatory" ? "/" : "/?page=" + p;
      return;
    }
    setReplay("");
    play(false);
    nav(p);
    history.replaceState(null, "", "/");
    window.scrollTo(0, 0);
  }
  function event(i: Incident) {
    return (
      <button key={i.id} className="event" onClick={() => follow(i)}>
        <Logo name={i.service} />
        <div>
          <b>{i.title}</b>
          <small>
            {i.service} · {stamp(i.updates.at(-1)!.time)}
          </small>
        </div>
        {i.scope.length > 0 && (
          <small className="scope">{i.scope.slice(0, 3).join(", ")}</small>
        )}
        <span>{i.status.replaceAll("_", " ")}</span>
        <ChevronRight />
      </button>
    );
  }
  const [limit, more] = useState(20);
  const [term, lookup] = useState("");
  const records = snapshot.incidents.filter((i) =>
    (i.service + " " + i.title).toLowerCase().includes(term.toLowerCase()),
  );
  const trace = historical
    ? services.map((s) => ({
        ...empty(s.name),
        state:
          s.name === incident.service ? phase(latest) : ("unknown" as const),
      }))
    : services;
  return (
    <>
      <header>
        <div className="wrap">
          <a href="/" className="logo">
            <svg width="43" height="36" viewBox="0 0 46 36">
              <path
                d="M1 20H10L16 7L22 31L29 3L35 20H45"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.4"
                strokeLinejoin="round"
              />
            </svg>
            PULSE
          </a>
          <nav>
            {["Observatory", "Incidents", "Coverage"].map((p, n) => {
              const Icon = [Radio, History, Layers][n];
              return (
                <button
                  key={p}
                  className={page === p ? "current" : ""}
                  onClick={() => go(p)}
                >
                  <Icon />
                  {p}
                </button>
              );
            })}
          </nav>
          <div className="end">
            <time>
              <Clock3 />
              {clock(incident ? t : now)} UTC
            </time>
            <a className="action" href={demo ? "/" : "/demo"}>
              {demo ? <ArrowLeft /> : <Play />}
              {demo ? "Exit demo" : "Play demo"}
            </a>
          </div>
        </div>
      </header>
      <main className="wrap">
        {offline && (
          <p role="alert">
            Disconnected · showing cached evidence only. Retrying every 30
            seconds.
          </p>
        )}
        {replay && !incident && !loading && (
          <p>
            Incident unavailable in retained history.{" "}
            <button onClick={() => go("Incidents")}>Browse incidents</button>
          </p>
        )}
        <div className="heading">
          <div>
            <h1>
              {incident
                ? "Incident time machine"
                : page === "Observatory"
                  ? "Internet overview"
                  : page}
              {demo ? (
                <em>Simulated scenario</em>
              ) : incident ? (
                <em>Replay</em>
              ) : (
                <em
                  className={
                    offline || !last || services.every((s) => stale(s, now))
                      ? "unknown"
                      : "operational"
                  }
                >
                  <i />
                  {offline
                    ? "Offline"
                    : loading
                      ? "Connecting"
                      : !last
                        ? "Waiting"
                        : services.every((s) => stale(s, now))
                          ? "Stale"
                          : "Live"}
                </em>
              )}
            </h1>
            {!historical ? (
              <div className="summary">
                <span>{services.length} monitored services</span>
                {(Object.keys(labels) as Health[]).map((k) => {
                  const count = services.filter((s) => s.state === k).length;
                  return count ? (
                    <span key={k} className={k}>
                      <i />
                      {count} {labels[k].toLowerCase()}
                    </span>
                  ) : null;
                })}
              </div>
            ) : (
              <p>
                Reconstructed from published updates · other services unknown
              </p>
            )}
          </div>
          {demo ? null : incident ? (
            <button className="action" onClick={() => go("Observatory")}>
              <ArrowLeft /> Back to live
            </button>
          ) : (
            <div className="end">
              <small>
                {last
                  ? "Last updated " + clock(last) + " UTC"
                  : "Awaiting provider data"}
              </small>
              <button
                className="icon"
                aria-label="Refresh snapshot"
                disabled={loading}
                onClick={() => {
                  refreshSnapshot();
                }}
              >
                <RefreshCw className={loading ? "spin" : ""} />
              </button>
            </div>
          )}
        </div>
        {page === "Observatory" && (
          <>
            <div className={"grid " + (incident ? "playing" : "")}>
              <div className="panel visual" key={incident?.id || "live"}>
                <MapBoundary>
                  <Suspense
                    fallback={
                      <div className="earth">Loading geographic layer…</div>
                    }
                  >
                    <Globe
                      components={
                        historical
                          ? incident.service === "Cloudflare"
                            ? (latest?.components ?? [])
                            : []
                          : cf.state === "unknown"
                            ? []
                            : cf.components
                      }
                      demo={demo}
                      inspect={(name) => {
                        focusCity(name);
                        play(false);
                        select(incident ? "evidence" : "Cloudflare");
                      }}
                    />
                  </Suspense>
                </MapBoundary>
                <Pulse
                  services={trace}
                  open={(s) => {
                    play(false);
                    select(incident ? "evidence" : s.name);
                  }}
                />
              </div>
              {incident ? (
                <div className="panel replay">
                  <Timeline
                    {...{
                      incident,
                      updates,
                      t,
                      start,
                      end,
                      speed,
                      playing,
                      play,
                      share,
                      rate,
                      seek,
                      select,
                    }}
                  />
                </div>
              ) : (
                <div className="panel services">
                  <div className="row">
                    <b>
                      Services <span className="count">{list.length}</span>
                    </b>
                    <button className="plain" onClick={() => go("Coverage")}>
                      <Info /> Coverage
                    </button>
                  </div>
                  <div className="row search">
                    <label>
                      <Search />
                      <input
                        type="search"
                        placeholder="Search services"
                        aria-label="Search services"
                        value={search}
                        onChange={(e) => find(e.target.value)}
                      />
                    </label>
                    <label className="filter">
                      <SlidersHorizontal />
                      <select
                        aria-label="Filter status"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                      >
                        <option value="">All</option>
                        {Object.entries(labels).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {list.map((s) => (
                    <button
                      className="service"
                      key={s.name}
                      onClick={() => select(s.name)}
                    >
                      <Logo name={s.name} />
                      {s.name}
                      <span className="right">
                        {stale(s, now) && s.at
                          ? "Stale"
                          : conflict(s, now)
                            ? "Probe differs"
                            : ""}
                      </span>
                      <Status state={s.state} />
                      <ChevronRight />
                    </button>
                  ))}
                  {!list.length && <p>No matching services.</p>}
                </div>
              )}
            </div>
          </>
        )}
        {!incident && page !== "Coverage" && (
          <div className="panel log">
            <div className="row">
              <b>
                <TriangleAlert />{" "}
                {offline || services.some((s) => s.at && stale(s, now))
                  ? "Last reported incidents"
                  : "Active incidents"}{" "}
                <span className="count">{active.length}</span>
              </b>
              {page === "Observatory" && (
                <button className="plain" onClick={() => go("Incidents")}>
                  View history <ArrowRight />
                </button>
              )}
            </div>
            {services.some((s) => stale(s, now)) && (
              <p>
                Incomplete coverage. Stale services show their last known
                reports.
              </p>
            )}
            {active.map(event)}
            {!active.length && <p>No active reports in this snapshot.</p>}
            {page === "Incidents" && (
              <>
                <h2>Incident history</h2>
                <input
                  type="search"
                  placeholder="Search incidents"
                  aria-label="Search incidents"
                  value={term}
                  onChange={(e) => lookup(e.target.value)}
                />
                {records.slice(0, limit).map(event)}
                {!records.length && <p>No matching records.</p>}
                {limit < records.length && (
                  <button className="action" onClick={() => more(limit + 20)}>
                    Load more
                  </button>
                )}
              </>
            )}
          </div>
        )}
        {page === "Coverage" && (
          <div className="panel log">
            <h2>Evidence & limitations</h2>
            <p>
              Counts summarize the latest provider summaries. They describe
              these services only. We check every five minutes. Failed reads and
              samples older than eleven minutes become unknown. Provider
              publication may lag real events.
            </p>
            <p>
              The globe plots selected Cloudflare location components at
              approximate city centers. A component outage does not establish a
              citywide outage. Drag to rotate or focus the globe and use arrow
              keys.
            </p>
            <p>
              Each stylized beat encodes one service in list order. Color
              follows the status label. A solid flat line means major outage,
              dashes mean unknown. The moving highlight is decorative. Shape and
              movement do not measure traffic, availability or latency.
            </p>
            <p>
              Replay uses update creation times and present-day provider text,
              which may include edits. Severity comes from component changes. A
              resolved pulse refers only to that incident. Unknown means
              insufficient evidence. Coincidence does not establish dependency.
            </p>
            {services.map((s, n) => (
              <a key={s.name} href={sources[n].url} className="service">
                <Logo name={s.name} />
                {s.name}
                <small className="right">{stamp(s.at)}</small>
                <ArrowUpRight />
              </a>
            ))}
          </div>
        )}
        {incident && (
          <div className="panel log">
            <b>
              <Activity /> Follow the ripple
            </b>
            <p>
              Updates from other incidents within 30 minutes of the latest
              update, up to the replay cursor. Relationships unknown. No
              verified dependencies.
            </p>
            {(() => {
              const nearby = snapshot.incidents.flatMap((i) =>
                i.id === incident.id
                  ? []
                  : known(i, t)
                      .filter((u) => Math.abs(u.time - latest!.time) <= 1800000)
                      .map((u) => (
                        <p key={i.id + u.id}>
                          {stamp(u.time)} · {i.service} · {u.status} · {u.body}
                        </p>
                      )),
              );
              return nearby.length ? (
                nearby
              ) : (
                <small>No coincident reports in retained coverage.</small>
              );
            })()}
          </div>
        )}
        <footer>
          PULSE &nbsp; / &nbsp; The Internet’s Vital Signs{" "}
          <button onClick={() => go("Coverage")}>
            Data & methodology <ArrowUpRight />
          </button>
        </footer>
      </main>
      {selected && (
        <Modal
          demo={demo}
          close={() => {
            focusCity("");
            select("");
          }}
        >
          {service ? (
            <>
              <h2>
                <Logo name={service.name} />
                {service.name}
              </h2>
              <Status state={service.state} />
              {city && (
                <p>
                  {city} ·{" "}
                  {service.components.find((c) => c.name === city)?.raw}
                </p>
              )}
              <p>
                Provider report · {service.description} (
                {service.raw || "unknown"})
              </p>
              <small>
                {stale(service, now) || offline
                  ? "Stale or unavailable"
                  : "Fresh"}{" "}
                · Collected {stamp(service.at)}
              </small>
              <a href={src!.url}>
                Official status <ArrowUpRight />
              </a>
              <p>
                Provider self-report only. Individual user experience may
                differ.
              </p>
              {conflict(service, now) && (
                <p>
                  Conflict · Provider reports operational but our homepage check
                  failed or returned a server error.
                </p>
              )}
              {service.historyFailed && (
                <p>Recent history failed to refresh.</p>
              )}
              <h3>
                {offline || stale(service, now)
                  ? "Last reported incidents"
                  : "Active incidents"}
              </h3>
              {active.filter((i) => i.service === service.name).map(event)}
              {!service.active.length && (
                <small>No active reports available.</small>
              )}
              <details>
                <summary>
                  Provider components ({service.components.length})
                </summary>
                {service.components.map((c, n) => (
                  <p key={n}>
                    {c.name} · {c.raw}
                  </p>
                ))}
              </details>
              <details>
                <summary>Probe history ({service.observations.length})</summary>
                {observations(service, now)}
              </details>
              <h3>Recent incidents</h3>
              {data.incidents
                .filter(
                  (i) =>
                    i.service === service.name &&
                    !service.active.includes(i.id),
                )
                .slice(0, 8)
                .map(event)}
            </>
          ) : (
            incident &&
            latest && (
              <>
                <h2>Evidence lens</h2>
                <strong>
                  {incident.service} · {latest.status}
                </strong>
                <p>{latest.body}</p>
                <small>Published {stamp(latest.time)}</small>
                {demo ? (
                  <p>
                    Deterministic example. All locations and events are
                    simulated.
                  </p>
                ) : (
                  <>
                    <a
                      href={
                        src!.url +
                        (data.services.some((s) =>
                          s.active.includes(incident.id),
                        )
                          ? "/api/v2/summary.json"
                          : "/api/v2/incidents.json")
                      }
                    >
                      Provider feed <ArrowUpRight />
                    </a>
                    <p>
                      Provider self-report. Reconstructed from creation times,
                      possibly edited later. Impact beyond the named components
                      is unknown.
                    </p>
                  </>
                )}
                {!demo && t === end && incident.scope.length > 0 && (
                  <p>Reported scope · {incident.scope.join(", ")}</p>
                )}
                <h3>Reported changes</h3>
                {latest.components.map((c) => (
                  <p key={c.name}>
                    {c.name} · {c.raw}
                  </p>
                ))}
                {!latest.components.length && (
                  <p>No structured component changes reported.</p>
                )}
                {!demo &&
                  observations(
                    data.services.find((s) => s.name === incident.service)!,
                    t,
                  )}
              </>
            )
          )}
        </Modal>
      )}
      {sharing && incident && (
        <Modal demo={demo} close={() => share(false)}>
          <Share incident={incident} t={t} />
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
