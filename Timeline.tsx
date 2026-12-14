import {
  History,
  Share2,
  Pause,
  Play,
  RotateCcw,
  Layers,
  ArrowRight,
} from "lucide-react";
import { Logo, clock, stamp } from "./Display";
import { labels, type Incident, type Update } from "./model";
type Props = {
  incident: Incident;
  updates: Update[];
  t: number;
  start: number;
  end: number;
  speed: number;
  playing: boolean;
  play: (v: boolean) => void;
  share: (v: boolean) => void;
  rate: (v: number) => void;
  seek: (v: number) => void;
  select: (v: string) => void;
};
export default function Timeline({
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
}: Props) {
  const demo = incident.kind === "simulation",
    latest = updates.at(-1)!;
  const autoLens = demo && playing && t >= start + 420000 && t < start + 600000;
  return (
    <>
      <div className="row">
        <b>
          <History /> {demo ? "Simulated scenario" : "Incident replay"}
        </b>
        <button
          className="icon"
          onClick={() => {
            play(false);
            share(true);
          }}
          aria-label="Share incident"
        >
          <Share2 />
        </button>
      </div>
      <h2>
        <Logo name={incident.service} />
        {incident.service}
      </h2>
      <p>
        {demo
          ? updates.length === 1
            ? "Western Europe · Edge network"
            : incident.title
          : t === end
            ? incident.title
            : "Provider update · " + latest.status}
      </p>
      <div className="row">
        <strong>{stamp(t)}</strong>
        <select
          aria-label="Playback speed"
          value={speed}
          onChange={(e) => rate(+e.target.value)}
        >
          {[0.5, 1, 2, 4].map((x) => (
            <option key={x} value={x}>
              {x}×
            </option>
          ))}
        </select>
      </div>
      <div className="row">
        <button
          className="icon"
          aria-label={playing ? "Pause" : "Play replay"}
          onClick={() => {
            if (t === end) seek(start);
            play(!playing);
          }}
        >
          {playing ? <Pause /> : t === end ? <RotateCcw /> : <Play />}
        </button>
        <input
          type="range"
          aria-label="Replay position"
          min={start}
          max={end}
          value={t}
          onChange={(e) => {
            play(false);
            seek(+e.target.value);
          }}
        />
      </div>
      <button
        className="accent"
        onClick={() => {
          play(false);
          select("evidence");
        }}
      >
        <Layers /> Evidence lens <ArrowRight />
      </button>
      <div className="updates" key={latest.id + String(autoLens)}>
        {autoLens ? (
          <article className="autoLens">
            <strong>Evidence lens · Simulated</strong>
            <p>Edge routing · Partial outage</p>
            {latest.components.map((c) => (
              <p key={c.name}>
                {c.name} · {c.raw}
              </p>
            ))}
            <small>Scope limited to two simulated locations.</small>
          </article>
        ) : (
          updates
            .slice()
            .reverse()
            .map((u) => (
              <article key={u.id}>
                <strong>
                  {clock(u.time)} · {u.status}
                </strong>
                <p>{u.body}</p>
                {u.components.map((c) => (
                  <small key={c.name}>
                    {c.name} · {labels[c.state]}
                  </small>
                ))}
              </article>
            ))
        )}
      </div>
    </>
  );
}
