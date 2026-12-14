# Product notes · December 14, 2026

- [StatusGator](https://statusgator.com/) makes provider search central and distinguishes early signals. Separate provider claims from any local measurements.
- [Cloudflare Radar](https://radar.cloudflare.com/outage-center) ties network events to place and time. Only map components with explicit location evidence.
- [ThousandEyes](https://www.thousandeyes.com/outages/) pairs a map with outage analysis. Let people move from a point to the provider record.
- [Uptime Kuma](https://github.com/louislam/uptime-kuma) shows the value of simple self-hosted checks. A local HTTP result has much narrower scope than the application.
- [GitHub Status](https://www.githubstatus.com/) exposes component states and incident chronology. Bring those together across providers with a publication-time scrubber.

Checked both /api/v2/summary.json and /api/v2/incidents.json for all eight sources in model.ts. [Statuspage API](https://www.githubstatus.com/api) separates current summary from recent incidents. OpenAI lacks some affected_components arrays. Cloudflare has city codes and long-running incidents missing from recent history. Read both. [Meta](https://metastatus.com/whatsapp-business-api) covers business products. No verified equivalent for consumer WhatsApp or Instagram here.

[React](https://react.dev/reference/react) and [Vite](https://vite.dev/guide/) for the client, [orthographic projection](https://d3js.org/d3-geo/projection) for the map and [Node SQLite](https://nodejs.org/api/sqlite.html) for a single-host durable collector. No browser API keys or GPU requirement.
