import "server-only";
// Accounts + saved analyses in one SQLite file (Node's built-in node:sqlite, no extra dependency).
// ponytail: single-file SQLite on the app server; move to a hosted DB if this ever runs on more than one instance.
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { AnalysisResult } from "./types";

let conn: DatabaseSync | null = null;
/** Opened on first use, not at import, so parallel build workers don't race on the file. */
function db(): DatabaseSync {
  if (conn) return conn;
  const dir = path.join(process.cwd(), ".data"); // gitignored
  fs.mkdirSync(dir, { recursive: true });
  conn = new DatabaseSync(path.join(dir, "app.db"), { timeout: 5000 });
  conn.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, pw TEXT NOT NULL,
      created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS analyses (
      id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      idea TEXT NOT NULL, ran_at TEXT NOT NULL, result TEXT NOT NULL);
  `);
  return conn;
}

const COOKIE = "ws_session";
const WEEK = 7 * 24 * 3600;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

function hashPw(pw: string, salt = randomBytes(16).toString("hex")) {
  return `${salt}:${scryptSync(pw, salt, 64).toString("hex")}`;
}
function checkPw(pw: string, stored: string) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(Buffer.from(hash, "hex"), scryptSync(pw, salt, 64));
}
const DUMMY = hashPw("timing-equalizer"); // same scrypt cost whether or not the email exists

export function createUser(email: string, pw: string): number | null {
  try {
    return Number(db().prepare("INSERT INTO users (email, pw) VALUES (?, ?)").run(email, hashPw(pw)).lastInsertRowid);
  } catch {
    return null; // email already registered
  }
}

export function login(email: string, pw: string): number | null {
  const u = db().prepare("SELECT id, pw FROM users WHERE email = ?").get(email) as { id: number; pw: string } | undefined;
  const ok = checkPw(pw, u?.pw ?? DUMMY);
  return u && ok ? u.id : null;
}

/** Creates a session and returns the Set-Cookie header value. Only the token's hash is stored. */
export function startSession(userId: number): string {
  const token = randomBytes(32).toString("base64url");
  db().prepare("DELETE FROM sessions WHERE expires < ?").run(Date.now());
  db().prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(sha(token), userId, Date.now() + WEEK * 1000);
  // ponytail: no Secure flag because the app is served over http on 127.0.0.1; add Secure when deployed behind https.
  return `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${WEEK}`;
}

const tokenOf = (req: Request) =>
  (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

export function sessionUser(req: Request): { id: number; email: string } | null {
  const t = tokenOf(req);
  if (!t) return null;
  return (db()
    .prepare("SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?")
    .get(sha(t), Date.now()) as { id: number; email: string } | undefined) ?? null;
}

export function endSession(req: Request): string {
  const t = tokenOf(req);
  if (t) db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha(t));
  return `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;
}

export function saveAnalysis(userId: number, r: AnalysisResult) {
  db().prepare("INSERT INTO analyses (user_id, idea, ran_at, result) VALUES (?, ?, ?, ?)").run(
    userId, r.idea.name, r.ran_at, JSON.stringify(r));
}

export const listAnalyses = (userId: number) =>
  db().prepare("SELECT id, idea, ran_at FROM analyses WHERE user_id = ? ORDER BY id DESC LIMIT 20").all(userId) as
    { id: number; idea: string; ran_at: string }[];

export function getAnalysis(userId: number, id: number): AnalysisResult | null {
  const row = db().prepare("SELECT result FROM analyses WHERE id = ? AND user_id = ?").get(id, userId) as
    { result: string } | undefined;
  return row ? JSON.parse(row.result) : null;
}
