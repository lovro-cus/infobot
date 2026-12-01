import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type { VideoSpec } from "../shared/spec";
import { paths } from "./config";

const db = new DatabaseSync(paths.db);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS videos (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    status TEXT NOT NULL,            -- queued | rendering | done | failed
    title TEXT NOT NULL,
    topic TEXT NOT NULL,
    spec TEXT NOT NULL,
    error TEXT,
    duration_sec REAL,
    progress REAL,
    youtube_url TEXT,
    instagram_url TEXT
  );
  CREATE TABLE IF NOT EXISTS ideas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL,
    title TEXT NOT NULL,
    angle TEXT,
    data_hint TEXT,
    score INTEGER,
    status TEXT NOT NULL DEFAULT 'new', -- new | used | dropped
    video_id TEXT
  );
`);

export type VideoRow = {
  id: string;
  created_at: string;
  updated_at: string;
  status: "queued" | "rendering" | "done" | "failed";
  title: string;
  topic: string;
  spec: string;
  error: string | null;
  duration_sec: number | null;
  progress: number | null;
  youtube_url: string | null;
  instagram_url: string | null;
};

export type IdeaRow = {
  id: number;
  created_at: string;
  title: string;
  angle: string | null;
  data_hint: string | null;
  score: number | null;
  status: "new" | "used" | "dropped";
  video_id: string | null;
};

const now = () => new Date().toISOString();

export const videos = {
  create(spec: VideoSpec): VideoRow {
    // Nepredvidljiv id: povezave do datotek so javne, a jih ni mogoče uganiti.
    const id = randomBytes(9).toString("base64url");
    const t = now();
    db.prepare(
      `INSERT INTO videos (id, created_at, updated_at, status, title, topic, spec) VALUES (?, ?, ?, 'queued', ?, ?, ?)`,
    ).run(id, t, t, spec.title, spec.topic, JSON.stringify(spec));
    return this.get(id)!;
  },
  get(id: string): VideoRow | undefined {
    return db.prepare(`SELECT * FROM videos WHERE id = ?`).get(id) as VideoRow | undefined;
  },
  list(limit = 50): VideoRow[] {
    return db.prepare(`SELECT * FROM videos ORDER BY created_at DESC LIMIT ?`).all(limit) as VideoRow[];
  },
  topics(): { topic: string; title: string; created_at: string }[] {
    return db
      .prepare(`SELECT topic, title, created_at FROM videos WHERE status != 'failed' ORDER BY created_at DESC`)
      .all() as { topic: string; title: string; created_at: string }[];
  },
  nextQueued(): VideoRow | undefined {
    return db.prepare(`SELECT * FROM videos WHERE status = 'queued' ORDER BY created_at LIMIT 1`).get() as VideoRow | undefined;
  },
  update(id: string, fields: Partial<Omit<VideoRow, "id" | "created_at">>) {
    const keys = Object.keys(fields);
    if (!keys.length) return;
    const sets = keys.map((k) => `${k} = ?`).join(", ");
    db.prepare(`UPDATE videos SET ${sets}, updated_at = ? WHERE id = ?`).run(
      ...keys.map((k) => (fields as Record<string, string | number | null>)[k] ?? null),
      now(),
      id,
    );
  },
  delete(id: string) {
    db.prepare(`DELETE FROM videos WHERE id = ?`).run(id);
  },
  /** Po ponovnem zagonu: nedokončane renderje vrni v vrsto. */
  requeueStuck() {
    db.prepare(`UPDATE videos SET status = 'queued', progress = NULL WHERE status = 'rendering'`).run();
  },
  counts() {
    return db.prepare(`SELECT status, COUNT(*) AS n FROM videos GROUP BY status`).all() as { status: string; n: number }[];
  },
};

export const ideas = {
  add(items: { title: string; angle?: string; data_hint?: string; score?: number }[]): IdeaRow[] {
    const stmt = db.prepare(`INSERT INTO ideas (created_at, title, angle, data_hint, score) VALUES (?, ?, ?, ?, ?)`);
    const ids: number[] = [];
    for (const i of items) {
      const r = stmt.run(now(), i.title, i.angle ?? null, i.data_hint ?? null, i.score ?? null);
      ids.push(Number(r.lastInsertRowid));
    }
    return ids.map((id) => db.prepare(`SELECT * FROM ideas WHERE id = ?`).get(id) as IdeaRow);
  },
  list(status?: string, limit = 50): IdeaRow[] {
    if (status)
      return db.prepare(`SELECT * FROM ideas WHERE status = ? ORDER BY COALESCE(score, 0) DESC, id DESC LIMIT ?`).all(status, limit) as IdeaRow[];
    return db.prepare(`SELECT * FROM ideas ORDER BY id DESC LIMIT ?`).all(limit) as IdeaRow[];
  },
  setStatus(id: number, status: string, videoId?: string) {
    db.prepare(`UPDATE ideas SET status = ?, video_id = COALESCE(?, video_id) WHERE id = ?`).run(status, videoId ?? null, id);
  },
};
