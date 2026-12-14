import { useState, useEffect } from "react";
import { known, type Incident, sources } from "./model";
export default function Share({
  incident,
  t,
}: {
  incident: Incident;
  t: number;
}) {
  const demo = incident.kind === "simulation";
  const url =
    location.origin +
    (demo ? "/demo?" : "/?incident=" + incident.id + "&") +
    "at=" +
    Math.floor(t);
  const [image, set] = useState(""),
    [message, say] = useState("");
  useEffect(() => {
    const u = known(incident, t).at(-1)!;
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const g = c.getContext("2d")!;
    g.fillStyle = "#091321";
    g.fillRect(0, 0, 1200, 675);
    g.fillStyle = "#4bf6ce";
    g.font = "bold 34px Inter Variable";
    g.fillText(
      "∿  P U L S E     /     " +
        (demo ? "SIMULATED SCENARIO" : "PROVIDER REPORT"),
      60,
      85,
    );
    g.fillStyle = "white";
    g.font = "bold 64px Inter Variable";
    g.fillText(incident.service + " · " + u.status, 60, 190, 1080);
    g.font = "42px Inter Variable";
    let line = "",
      row = 0;
    for (const word of u.body.split(/\s+/)) {
      if (g.measureText(line + word).width > 1060) {
        g.fillText(line + (row === 2 ? "…" : ""), 60, 275 + row * 55, 1080);
        line = "";
        row++;
      }
      if (row === 3) break;
      line += word + " ";
    }
    if (line) g.fillText(line, 60, 275 + row * 55, 1080);
    g.fillStyle = "#abc4dc";
    g.font = "32px Inter Variable";
    g.fillText(
      "Scope · " +
        (u.components
          .map((c) => c.name)
          .join(", ")
          .slice(0, 54) || "Service report"),
      60,
      470,
      1080,
    );
    g.fillText(
      new Date(u.time).toISOString().replace("T", " ").slice(0, 19) +
        " UTC    /    " +
        (demo
          ? "PULSE simulation"
          : sources.find((s) => s.name === incident.service)?.url),
      60,
      540,
      1080,
    );
    g.fillStyle = "#4bf6ce";
    g.fillText(url, 60, 620, 1080);
    set(c.toDataURL());
  }, [incident, t, url, demo]);
  return (
    <>
      <h2>Share incident</h2>
      <img width="100%" src={image || undefined} alt="Incident card preview" />
      <input
        readOnly
        aria-label="Incident link"
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <div className="row">
        <a className="action" href={image} download="pulse.png">
          Download PNG
        </a>
        <button
          className="action"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              say("Link copied");
            } catch {
              say("Select the link above to copy manually");
            }
          }}
        >
          Copy link
        </button>
        {typeof navigator.share === "function" && (
          <button
            className="action"
            onClick={() =>
              navigator
                .share({ url, title: "PULSE" })
                .catch(() => say("Sharing cancelled"))
            }
          >
            Share
          </button>
        )}
      </div>
      <p role="status">{message}</p>
    </>
  );
}
