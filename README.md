# PULSE — The Internet’s Vital Signs

A self-hosted, read-only observatory for eight public status pages. Inspect a named component, compare the provider's account with a local HTTP sample, or replay an incident one published update at a time.

![Simulated Cloudflare incident in PULSE](public/preview.png)

## Run locally

Use Node.js 24.22 or later in the 24.x line with npm. The server uses Node's built-in TypeScript stripping and SQLite. Run from this directory.

```sh
npm ci
npm run build
npm run worker -- --once
npm start
```

Open http://localhost:3000. To keep data current, run **npm run worker** in another terminal in the same directory. The one-shot run is optional if the worker is already running. Without a worker, an empty installation waits for evidence and previous readings eventually become stale.

For an offline demonstration, skip the worker entirely after installation and build. Open http://localhost:3000/demo. Each fresh visit plays 15 simulated minutes in 15 seconds. A normal edge degrades, routing fails, evidence appears, and two locations recover. Use the slider, speed control or Evidence lens to explore. Share creates a position-specific URL and downloadable PNG. A localhost link only works on your machine. For a screen capture, use a 1440 × 900 viewport, record the tab, reload /demo at 1× and trim from the first rendered globe through recovery.

## Sources and interpretation

PULSE reads **/api/v2/summary.json** and **/api/v2/incidents.json** at each of these origins:

[GitHub](https://www.githubstatus.com) · [OpenAI](https://status.openai.com) · [Cloudflare](https://www.cloudflarestatus.com) · [Discord](https://discordstatus.com) · [Vercel](https://www.vercel-status.com) · [Reddit](https://www.redditstatus.com) · [Dropbox](https://status.dropbox.com) · [DigitalOcean](https://status.digitalocean.com)

- The summary owns current status and active incident membership. Recent incident feeds provide history and can omit long-running incidents. Counts are derived from monitored providers only. Unknown includes missing, failed or stale summaries. Scheduled maintenance calendars are outside coverage. The app recognizes maintenance indicators and components.
- Statuspage indicators none, minor, major and critical mean operational, degraded, partial outage and major outage respectively. Component statuses use separate descriptive strings. An incident's impact and a provider's aggregate indicator can disagree. Raw values remain in the snapshot. The pulse uses color per provider, a flat line for major outage and dashes for missing data. The sweep and waveform heights are decorative.
- The globe uses selected Cloudflare codes and approximate city coordinates in locations.ts. A marker describes one provider component. Rotation is manual. No inferred customer locations, routes or global traffic. The simulation uses synthetic states at two real cities. See [research](RESEARCH.md) for exclusions and product choices.
- Optional **PROBES=1 npm run worker** checks public homepages from one server. Dropbox is excluded after a rate-limited check. Targets in model.ts are fixed. HEAD requests stop at the first response. Milliseconds measure elapsed wall time through response headers or failure, including connection setup when needed. Zero HTTP code denotes a failed request. HTTP 429 can indicate throttling. A 2xx response cannot establish product functionality. A recent failure or 5xx alongside an operational provider triggers a disagreement flag. A successful homepage during an incident cannot disprove the incident.
- The evidence lens shows provider text rendered as plain text. Replay uses update creation timestamps in UTC, excluding later updates even when providers backdate display times. Current incident titles and component scope are withheld until the final frame of a real replay. This is a reconstruction using the latest available text. Upstream edits, omissions or deletions can change it. It is not an immutable archive. The replay pulse summarizes that incident only, with unknown severity when unsupported. Resolution refers to the selected incident only. Coincident updates within 30 minutes of the latest visible event are context, with no dependency inference. One-update reports offer a single snapshot.

## How it works

1. **worker.ts** claims each provider via a conditional SQLite upsert every five minutes. Three collection lanes bound concurrency. **adapter.ts** validates the two JSON envelopes with Zod, limits each to 3 MB, sets an eight-second deadline and retries once with jitter. Rate limits defer the next claim, honoring Retry-After. The worker isolates source errors and marks the last good summary stale immediately. Failed history reads retain previous history. Successful summaries older than eleven minutes also become unknown.
2. **store.ts** bootstraps schema v1 on startup. WAL and transactions keep updates atomic. Keys combine provider and upstream incident ID. Duplicate update IDs collapse within each report. Each poll replaces that incident's latest account. Collection time is separate from event time. Retention is 60 recent incidents per service plus any older active ones and 288 homepage samples per service. Current component lists overwrite earlier snapshots. Demo records are rejected at persistence and live client boundaries.
3. **server.ts** serves static files and a read-only /api/snapshot. The serialized response is shared for five seconds with Express ETag revalidation. Visible clients poll every 30 seconds. This avoids persistent streaming connections for a five-minute upstream cadence. Refresh reads this cache without contacting providers. Offline clients retain the previous evidence in memory.
4. **Globe.tsx** loads geometry separately, projects a sampled land mask to Canvas 2D and positions accessible location labels over it. It caps pixel ratio at two and redraws geometry only on view changes. WebGL is unnecessary. Component lists remain available if the layer fails. The replay timer pauses in background tabs. Reduced motion disables decorative animations.
5. **Share.tsx** creates cards in the browser and offers native sharing or a link. The site preview is a static, clearly labeled simulation. Individual cards can be attached manually. Social crawlers may require an absolute public image URL in index.html.

## Deployment

Use a persistent Node host with a local writable volume. Run npm ci and npm run build during the build stage. Supervise npm start and npm run worker independently, using the same DB path. Set environment variables in your process manager (see .env.example, which is not automatically loaded). PORT defaults to 3000, DB to pulse.db and probes to off. The server binds all interfaces. Put TLS and public rate limiting at the reverse proxy and restrict direct access to the app port. The in-process API limiter allows 120 reads per IP per minute. A proxy can share that quota across users, so configure trusted proxy hops for your own topology before scaling. Never accept arbitrary forwarded addresses.

Keep the SQLite files outside the static directory. Use SQLite's backup facility for online backups. Multiple local workers sharing this database respect the same schedule, but one worker is enough. Ephemeral functions and independent disks cannot coordinate the collector. For multiple hosts move records and leases to a shared transactional database, then split archives from hot status responses. Check provider terms, polling allowances and branding rules before operating a public instance.

## Verification and roadmap

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
```

Alternatively set CHROMIUM to a local Chromium binary. Browser tests use an isolated server on port 3166 and fixtures, with WebGL disabled. Use the one-shot worker for a live integration check. See [contribution guidelines](CONTRIBUTING.md).

Next priorities are immutable update revisions, separate on-demand archive retrieval, and more verified location mappings. No uptime estimate is derived from incident text.

MIT for project code. Provider names, marks and reports belong to their respective owners. Map geometry via world-atlas and Natural Earth. Icons via Lucide and react-icons (Simple Icons and Remix Icon). Inter and IBM Plex Mono via Fontsource under the SIL Open Font License.
