import express from "express";
import { rateLimit } from "express-rate-limit";
import { open } from "./store.ts";
import { resolve } from "node:path";
const app = express(),
  store = open();
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "no-referrer");
  res.set(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'",
  );
  next();
});
let expires = 0,
  data = "";
app.get(
  "/api/snapshot",
  rateLimit({ limit: 120, windowMs: 60000 }),
  (_req, res) => {
    if (Date.now() > expires) {
      data = JSON.stringify(store.snapshot());
      expires = Date.now() + 5000;
    }
    res.set("Cache-Control", "private, no-cache").type("json").send(data);
  },
);
app.use(express.static("dist"));
app.get("/demo", (_, res) => res.sendFile(resolve("dist/index.html")));
app.listen(Number(process.env.PORT || 3000), "0.0.0.0");
