import { useEffect, useRef, Component, type ReactNode } from "react";
import { Activity, X } from "lucide-react";
import { labels, sources, type Health, type Service } from "./model";
export class MapBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="earth">
        <p>
          Geographic view unavailable. Service details remain accessible below.
        </p>
      </div>
    ) : (
      this.props.children
    );
  }
}
import {
  SiGithub,
  SiCloudflare,
  SiDiscord,
  SiVercel,
  SiReddit,
  SiDropbox,
  SiDigitalocean,
} from "react-icons/si";
import { RiOpenaiFill } from "react-icons/ri";
const logos = [
  SiGithub,
  RiOpenaiFill,
  SiCloudflare,
  SiDiscord,
  SiVercel,
  SiReddit,
  SiDropbox,
  SiDigitalocean,
];
function Logo({ name }: { name: string }) {
  const n = sources.findIndex((s) => s.name === name),
    Icon = logos[n];
  return (
    <Icon
      className="brand"
      style={{
        color: [
          "white",
          "white",
          "#ff9038",
          "#8189ff",
          "white",
          "#ff561f",
          "#4387ff",
          "#159aff",
        ][n],
      }}
    />
  );
}
const clock = (t: number) => new Date(t).toISOString().slice(11, 19);
const stamp = (t: number) =>
  t
    ? new Date(t).toISOString().slice(0, 19).replace("T", " ") + " UTC"
    : "No collection yet";
function Modal({
  demo,
  children,
  close,
}: {
  demo: boolean;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <button className="dismiss icon" aria-label="Close" onClick={close}>
          <X />
        </button>
        {demo && <strong>Simulated scenario</strong>}
        {children}
      </section>
    </dialog>
  );
}
function Status({ state }: { state: Health }) {
  return (
    <span className={"status " + state}>
      <i />
      {labels[state]}
    </span>
  );
}
function Pulse({
  services,
  open,
}: {
  services: Service[];
  open: (s: Service) => void;
}) {
  return (
    <div className="pulse">
      <div className="row">
        <b>
          <Activity /> Service pulse
        </b>
        <small>One beat per provider</small>
      </div>
      <div className="wave">
        {services.map((s) => (
          <button
            key={s.name}
            className={s.state}
            aria-label={s.name + " " + labels[s.state]}
            title={s.name + " · " + labels[s.state]}
            onClick={() => open(s)}
          >
            <svg viewBox="0 0 100 55" preserveAspectRatio="none">
              <path
                d={
                  s.state === "unknown"
                    ? "M0 32H100"
                    : s.state === "major"
                      ? "M0 32H100"
                      : "M0 32 H15 Q18 32 20 28 Q23 23 26 29 L29 32 H36 L40 38 L46 5 L51 49 L56 26 L60 32 H69 Q76 16 83 32 H100"
                }
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                vectorEffect="non-scaling-stroke"
                strokeDasharray={s.state === "unknown" ? "4 5" : ""}
              />
            </svg>
            <span>{s.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
const observations = (s: Service, cutoff: number) => (
  <>
    <h3>Direct observations</h3>
    <p>
      One server, public homepage HEAD request. A response does not establish
      application health. A rate limit gives no availability verdict.
    </p>
    {s.observations
      .filter((o) => o.time <= cutoff)
      .reverse()
      .map((o) => (
        <small key={o.time}>
          {stamp(o.time)} ·{" "}
          {o.code === 429
            ? "Rate limited"
            : o.code
              ? "HTTP " + o.code
              : "Request failed"}{" "}
          · {o.ms} ms
        </small>
      ))}
    {!s.observations.some((o) => o.time <= cutoff) && (
      <p>No measurements available for this period.</p>
    )}
  </>
);
export { Logo, Modal, clock, stamp, Status, Pulse, observations };
