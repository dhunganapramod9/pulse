import { useRef, useState, useLayoutEffect } from "react";
import {
  geoOrthographic,
  geoPath,
  geoGraticule10,
  geoEquirectangular,
  geoDistance,
} from "d3-geo";
import { feature } from "topojson-client";
import atlas from "world-atlas/land-110m.json";
import type { Topology, GeometryCollection } from "topojson-specification";
import { Expand, Shrink, Plus, Minus, LocateFixed, Globe2 } from "lucide-react";
import { cities } from "./locations";
import { labels, type Component } from "./model";
const land = feature(
  atlas as unknown as Topology,
  atlas.objects.land as unknown as GeometryCollection,
);
function sample() {
  const mask = document.createElement("canvas");
  mask.width = 1440;
  mask.height = 720;
  const ctx = mask.getContext("2d")!;
  geoPath(
    geoEquirectangular()
      .scale(720 / Math.PI)
      .translate([720, 360]),
    ctx,
  )(land);
  ctx.fill();
  const pixels = ctx.getImageData(0, 0, 1440, 720).data;
  const points: [number, number][] = [];
  for (let lat = -80; lat < 85; lat += 0.72)
    for (
      let lon = -180;
      lon < 180;
      lon += 0.72 / Math.cos((lat * Math.PI) / 180)
    ) {
      if (
        pixels[
          (Math.floor(360 - lat * 4) * 1440 + Math.floor(720 + lon * 4)) * 4 + 3
        ] > 100
      )
        points.push([lon, lat]);
    }
  return points;
}
const points = sample();
export default function Globe({
  components,
  demo,
  inspect,
}: {
  components: Component[];
  demo: boolean;
  inspect: (city: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    drag = useRef<number | null>(null);
  const [rotation, rotate] = useState(demo ? -5 : 15),
    [zoom, setZoom] = useState(1),
    [full, expand] = useState(false);
  const [size, resize] = useState([0, 0]);
  useLayoutEffect(() => {
    const c = ref.current!,
      observer = new ResizeObserver(() =>
        resize([c.clientWidth, c.clientHeight]),
      );
    observer.observe(c);
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") expand(false);
    }
    window.addEventListener("keydown", escape);
    return () => {
      observer.disconnect();
      window.removeEventListener("keydown", escape);
    };
  }, []);
  const [w, h] = size,
    r = Math.min(w * 0.47, h * 0.466) * zoom,
    x = w / 2,
    y = h * 0.503;
  const center: [number, number] = [-rotation, demo ? 43 : 24];
  const p = geoOrthographic()
    .translate([x, y])
    .rotate([rotation, -center[1]])
    .scale(r);
  useLayoutEffect(() => {
    if (!w) return;
    const c = ref.current!,
      d = Math.min(devicePixelRatio, 2);
    c.width = w * d;
    c.height = h * d;
    const ctx = c.getContext("2d")!;
    ctx.scale(d, d);
    const path = geoPath(p, ctx);
    ctx.fillStyle = "#082336";
    ctx.shadowColor = "#008fce";
    ctx.shadowBlur = 36 * d;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    const ocean = ctx.createRadialGradient(x, y, 0, x, y, r);
    ocean.addColorStop(0, "#061423");
    ocean.addColorStop(0.82, "#092438");
    ocean.addColorStop(0.97, "#0a3950");
    ocean.addColorStop(1, "#2584a1");
    ctx.fillStyle = ocean;
    ctx.fill();
    ctx.strokeStyle = "#66d8ff";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.beginPath();
    path(geoGraticule10());
    ctx.strokeStyle = "#56b7dc36";
    ctx.lineWidth = 0.55;
    ctx.stroke();
    ctx.beginPath();
    path(land);
    ctx.fillStyle = "#0e455d";
    ctx.fill();
    ctx.strokeStyle = "#50bdde95";
    ctx.stroke();
    ctx.fillStyle = "#4fb4d5";
    const a = Math.max(0.9, r / 155);
    for (const point of points) {
      if (geoDistance(point, center) > 1.53) continue;
      const [u, v] = p(point)!;
      ctx.fillRect(u - a / 2, v - a / 2, a, a);
    }
  }, [w, h, zoom, rotation, demo]);
  const markers = components.flatMap((c) => {
    const loc = cities[c.name.match(/\(([A-Z]{3})\)$/)?.[1] ?? ""];
    return loc ? [{ ...c, loc }] : [];
  });
  return (
    <div className={"earth " + (full ? "full" : "")}>
      <canvas
        ref={ref}
        aria-label="Geographic view. Use arrow keys to rotate."
        tabIndex={0}
        onKeyDown={(e) => {
          if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
            rotate(rotation + (e.key === "ArrowLeft" ? 10 : -10));
          }
        }}
        onPointerDown={(e) => {
          drag.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current !== null) {
            const dx = e.clientX - drag.current;
            drag.current = e.clientX;
            rotate((v) => v + dx * 0.32);
          }
        }}
        onLostPointerCapture={() => (drag.current = null)}
      />
      {w > 0 &&
        markers.map(({ loc, name, state }) => {
          if (geoDistance(loc, center) > 1.54) return null;
          const [left, top] = p(loc)!;
          return (
            <button
              key={name}
              onClick={() => inspect(name)}
              className={"pin " + state + (demo ? " featured" : "")}
              style={{ left, top }}
              tabIndex={-1}
              aria-label={name + " · " + labels[state]}
            >
              <span
                style={{
                  left: demo
                    ? name.startsWith("London")
                      ? "auto"
                      : 32
                    : left > w * 0.65
                      ? "auto"
                      : 0,
                  right: demo
                    ? name.startsWith("London")
                      ? 32
                      : "auto"
                    : left > w * 0.65
                      ? 0
                      : "auto",
                }}
              >
                {name.split(",")[0]} · {labels[state]}
              </span>
            </button>
          );
        })}
      <div className="mapTitle">
        <b>
          <Globe2 /> {demo ? "Simulated edge" : "Global network"}
        </b>
        <small>
          {markers.length
            ? markers.length + " Cloudflare locations"
            : "No mapped locations in this report"}
        </small>
      </div>
      <button
        className="expand icon"
        aria-label={full ? "Collapse map" : "Expand map"}
        onClick={() => expand(!full)}
      >
        {full ? <Shrink /> : <Expand />}
      </button>
      <div className="controls">
        <button
          aria-label="Zoom in"
          disabled={zoom >= 2}
          onClick={() => setZoom(zoom + 0.25)}
        >
          <Plus />
        </button>
        <button
          aria-label="Zoom out"
          disabled={zoom <= 0.75}
          onClick={() => setZoom(zoom - 0.25)}
        >
          <Minus />
        </button>
        <button
          aria-label="Recenter"
          onClick={() => {
            rotate(demo ? -5 : 15);
            setZoom(1);
          }}
        >
          <LocateFixed />
        </button>
      </div>
      <div className="key">
        {[...new Set(markers.map((m) => m.state))].sort().map((k) => (
          <small key={k} className={k}>
            <i />
            {labels[k]}
          </small>
        ))}
      </div>
    </div>
  );
}
