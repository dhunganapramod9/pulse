import { DatabaseSync } from "node:sqlite";
import {
  sources,
  empty,
  type Service,
  type Snapshot,
  type Incident,
} from "./model.ts";
export function open(file = process.env.DB || "pulse.db") {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS services(name TEXT PRIMARY KEY,data TEXT);
 CREATE TABLE IF NOT EXISTS incidents(id TEXT PRIMARY KEY,service TEXT,event INTEGER,collected INTEGER,data TEXT);
 CREATE TABLE IF NOT EXISTS schedule(name TEXT PRIMARY KEY,due INTEGER);
 PRAGMA user_version=1;`);
  function read(name: string): Service {
    const row = db.prepare("SELECT data FROM services WHERE name=?").get(name);
    return row ? JSON.parse(String(row.data)) : empty(name);
  }
  function save(s: Service, rows: Incident[]) {
    if (
      s.kind !== "provider" ||
      rows.some((i) => i.kind !== "provider" || i.service !== s.name)
    )
      throw Error("Only matching provider records may be persisted");
    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare("INSERT OR REPLACE INTO services VALUES (?,?)").run(
        s.name,
        JSON.stringify(s),
      );
      const put = db.prepare(
        "INSERT OR REPLACE INTO incidents VALUES (?,?,?,?,?)",
      );
      for (const i of rows)
        put.run(
          i.id,
          s.name,
          i.updates.at(-1)!.time,
          Date.now(),
          JSON.stringify(i),
        );
      db.prepare(
        "DELETE FROM incidents WHERE service=? AND id NOT IN (SELECT id FROM incidents WHERE service=? ORDER BY event DESC LIMIT 60) AND id NOT IN (SELECT value FROM json_each(?))",
      ).run(s.name, s.name, JSON.stringify(s.active));
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function snapshot(): Snapshot {
    db.exec("BEGIN");
    try {
      const services = sources.map((s) => read(s.name));
      const incidents = db
        .prepare("SELECT data FROM incidents ORDER BY event DESC")
        .all()
        .map((r) => JSON.parse(String(r.data)));
      return { services, incidents };
    } finally {
      db.exec("END");
    }
  }
  function claim(name: string, now: number) {
    return (
      db
        .prepare(
          "INSERT INTO schedule VALUES (?,?) ON CONFLICT(name) DO UPDATE SET due=excluded.due WHERE due<=?",
        )
        .run(name, now + 300000, now).changes === 1
    );
  }
  return { db, read, save, snapshot, claim };
}
