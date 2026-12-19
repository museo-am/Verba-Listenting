// Verba School online lessons: a small Cloudflare Worker in front of Cloudflare Realtime (SFU).
//
//  * /sfu/...        passes WebRTC session calls to Realtime with the secret app token, which never
//                    reaches the browser. Only the five calls a lesson needs are let through.
//  * /room/<room>    a WebSocket to one Durable Object per tutor room: who is in the lesson, the
//                    waiting room, chat, and the tutor's buttons (let in, mute, remove).
//
// Both require a lesson pass: the RS256 JWT the site already issues (tools/build.mjs for students,
// admin.html for the tutor), checked against JWT_PUBLIC_KEY. Media itself goes straight between
// the browser and Cloudflare; this Worker only sees small JSON messages.
//
// Settings (wrangler.jsonc vars / secrets):
//   REALTIME_SFU_APP_ID        Realtime SFU app id (var)
//   REALTIME_SFU_BEARER_TOKEN  Realtime SFU app token (secret)
//   JWT_PUBLIC_KEY             PEM public key of the lesson passes (var)
//   ALLOWED_ORIGINS            comma-separated site origins (var)

const SFU = "https://rtc.live.cloudflare.com/v1/apps/";
const SFU_PATHS = [
  /^sessions\/new$/,
  /^sessions\/[A-Za-z0-9_-]{8,128}\/tracks\/new$/,
  /^sessions\/[A-Za-z0-9_-]{8,128}\/tracks\/close$/,
  /^sessions\/[A-Za-z0-9_-]{8,128}\/renegotiate$/,
  /^sessions\/[A-Za-z0-9_-]{8,128}$/,
];
const ROOM_RE = /^[a-z0-9-]{1,64}$/;

/* ---------- lesson passes ---------- */
let keyCache = null;
async function publicKeys(env) {
  if (keyCache && keyCache.pem === env.JWT_PUBLIC_KEY) return keyCache.keys;
  const blocks = String(env.JWT_PUBLIC_KEY || "").replace(/\\n/g, "\n").match(/-----BEGIN PUBLIC KEY-----[\s\S]+?-----END PUBLIC KEY-----/g) || [];
  const keys = [];
  for (const b of blocks) {
    const der = Uint8Array.from(atob(b.replace(/-----[^-]+-----|\s+/g, "")), (c) => c.charCodeAt(0));
    keys.push(await crypto.subtle.importKey("spki", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
  }
  keyCache = { pem: env.JWT_PUBLIC_KEY, keys };
  return keys;
}
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
export async function checkPass(env, jwt) {
  if (typeof jwt !== "string" || jwt.length > 4096) return { why: "missing" };
  const parts = jwt.split(".");
  if (parts.length !== 3) return { why: "format" };
  let head, body;
  try {
    head = JSON.parse(new TextDecoder().decode(unb64u(parts[0])));
    body = JSON.parse(new TextDecoder().decode(unb64u(parts[1])));
  } catch { return { why: "format" }; }
  if (head.alg !== "RS256") return { why: "alg" };
  let ok = false;
  try {
    const data = new TextEncoder().encode(parts[0] + "." + parts[1]), sig = unb64u(parts[2]);
    for (const k of await publicKeys(env)) if (await crypto.subtle.verify("RSASSA-PKCS1-v1_5", k, sig, data)) { ok = true; break; }
  }
  catch (e) { return { why: "key: " + String(e && e.message || e).slice(0, 80) }; }
  if (!ok) return { why: "signature", kid: String(head.kid || "").slice(-12) };
  const now = Math.floor(Date.now() / 1000);
  if (typeof body.exp !== "number" || body.exp < now) return { why: "expired" };
  if (typeof body.nbf === "number" && body.nbf > now + 60) return { why: "not yet valid" };
  if (typeof body.room !== "string" || !ROOM_RE.test(body.room)) return { why: "room" };
  const u = (body.context && body.context.user) || {};
  return { pass: { room: body.room, tutor: u.moderator === true, tutorName: u.moderator === true ? String(u.name || "").slice(0, 40) : "" } };
}
export async function verifyPass(env, jwt) { return (await checkPass(env, jwt)).pass || null; }

/* ---------- http ---------- */
function allowedOrigin(env, origin) {
  const list = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return origin && list.includes(origin) ? origin : null;
}
function cors(env, req, res) {
  const o = allowedOrigin(env, req.headers.get("Origin"));
  const h = new Headers(res.headers);
  if (o) {
    h.set("Access-Control-Allow-Origin", o);
    h.set("Vary", "Origin");
    h.set("Access-Control-Allow-Headers", "authorization, content-type");
    h.set("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    h.set("Access-Control-Max-Age", "86400");
  }
  return new Response(res.body, { status: res.status, headers: h });
}
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return cors(env, req, new Response(null, { status: 204 }));
    if (url.pathname === "/" || url.pathname === "/health") return cors(env, req, json({ ok: true }));
    // why a pass is refused (no secrets in the answer), and whether the room can be reached
    if (url.pathname === "/check") {
      const r = await checkPass(env, url.searchParams.get("t"));
      const roomOk = r.pass ? !!env.ROOMS : null;
      return cors(env, req, json({ ok: !!r.pass, why: r.why || null, kid: r.kid || null, room: r.pass ? r.pass.room : null, tutor: r.pass ? r.pass.tutor : null, rooms: roomOk, sfu: !!(env.REALTIME_SFU_APP_ID && env.REALTIME_SFU_BEARER_TOKEN), origin: req.headers.get("Origin") || null, originOk: !!allowedOrigin(env, req.headers.get("Origin")), settings: Object.keys(env).sort(), keys: (String(env.JWT_PUBLIC_KEY || "").replace(/\\n/g, "\n").match(/-----BEGIN PUBLIC KEY-----[\s\S]+?-----END PUBLIC KEY-----/g) || []).map((b) => b.replace(/-----[^-]+-----|\s+/g, "").slice(40, 52)) }));
    }

    // WebSocket to the lesson room
    const rm = url.pathname.match(/^\/room\/([a-z0-9-]{1,64})$/);
    if (rm) {
      if (req.headers.get("Upgrade") !== "websocket") return json({ error: "websocket expected" }, 426);
      if (!allowedOrigin(env, req.headers.get("Origin"))) return json({ error: "origin" }, 403);
      const pass = await verifyPass(env, url.searchParams.get("t"));
      if (!pass || pass.room !== rm[1]) return json({ error: "pass" }, 403);
      const id = env.ROOMS.idFromName(pass.room);
      const fwd = new URL(req.url);
      fwd.searchParams.delete("t");
      fwd.searchParams.set("role", pass.tutor ? "tutor" : "student");
      if (pass.tutor) fwd.searchParams.set("tn", pass.tutorName);
      return env.ROOMS.get(id).fetch(new Request(fwd.toString(), req));
    }

    // Test results. The student's browser seals each result with the test's own key, so the server keeps
    // blobs it can't read; only the teacher's panel (which can make the key) opens them. A blob made
    // without the real link doesn't open either. One Durable Object per test keeps its results.
    const rp = url.pathname.match(/^\/results\/([a-z0-9-]{1,64})(\/delete)?$/);
    if (rp && req.method === "POST") {
      if (!allowedOrigin(env, req.headers.get("Origin"))) return json({ error: "origin" }, 403);
      const box = env.ROOMS.get(env.ROOMS.idFromName("results:" + rp[1]));
      if (rp[2]) {
        const pass = await verifyPass(env, (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""));
        if (!pass || !pass.tutor) return cors(env, req, json({ error: "pass" }, 403));
        return cors(env, req, await box.fetch("https://do/results-del", { method: "POST", body: await req.text() }));
      }
      const body = await req.text();
      if (!/^[A-Za-z0-9+/=]{40,60000}$/.test(body)) return cors(env, req, json({ error: "format" }, 400));
      return cors(env, req, await box.fetch("https://do/results-add", { method: "POST", body }));
    }
    if (url.pathname === "/results" && req.method === "GET") {
      const pass = await verifyPass(env, (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""));
      if (!pass || !pass.tutor) return cors(env, req, json({ error: "pass" }, 403));
      const shorts = [...new Set(String(url.searchParams.get("s") || "").split(","))].filter((x) => /^[a-z0-9-]{1,64}$/.test(x)).slice(0, 80);
      const out = {};
      await Promise.all(shorts.map(async (sh) => {
        const r = await env.ROOMS.get(env.ROOMS.idFromName("results:" + sh)).fetch("https://do/results-list");
        out[sh] = await r.json();
      }));
      return cors(env, req, json(out));
    }

    // Realtime SFU calls
    if (url.pathname.startsWith("/sfu/")) {
      const path = url.pathname.slice(5);
      if (!SFU_PATHS.some((re) => re.test(path))) return cors(env, req, json({ error: "path" }, 404));
      if (!allowedOrigin(env, req.headers.get("Origin"))) return json({ error: "origin" }, 403);
      const auth = req.headers.get("Authorization") || "";
      const pass = await verifyPass(env, auth.replace(/^Bearer\s+/i, ""));
      if (!pass) return cors(env, req, json({ error: "pass" }, 403));
      if (!["GET", "POST", "PUT"].includes(req.method)) return cors(env, req, json({ error: "method" }, 405));
      const body = req.method === "GET" ? undefined : await req.text();
      if (body && body.length > 200000) return cors(env, req, json({ error: "size" }, 413));
      const r = await fetch((env.SFU_BASE || SFU) + encodeURIComponent(env.REALTIME_SFU_APP_ID) + "/" + path, {
        method: req.method,
        headers: { Authorization: "Bearer " + env.REALTIME_SFU_BEARER_TOKEN, "content-type": "application/json" },
        body,
      });
      return cors(env, req, new Response(r.body, { status: r.status, headers: { "content-type": "application/json" } }));
    }
    return json({ error: "not found" }, 404);
  },
};

/* ---------- one lesson room ----------
   Every WebSocket carries its person in its attachment (so the room survives hibernation):
   { pid, cid, name, role, admitted, pub, scr, scrA, aud, audT, mic, cam, hand }
   Marks on a shared screen ("ink") are kept in memory only (this.ink) and cleared when sharing stops.
   Stored: lobby (bool, default on) and the browsers the tutor let in today (cid -> time). */
const ADMIT_KEEP = 8 * 3600 * 1000;
const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);

export class LessonRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.ink = [];
    this.ctx.blockConcurrencyWhile(async () => { this.room = (await this.ctx.storage.get("room")) || null; });
  }
  sendInk(ws) { if (this.ink.length) this.send(ws, { t: "inklog", ops: this.ink }); }
  clearInk() {
    this.ink = [];
    for (const p of this.people()) if (p.a.admitted) this.send(p.ws, { t: "ink", op: { k: "x" } });
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/results-add") {
      const list = (await this.ctx.storage.get("results")) || [], now = Date.now();
      if (list.filter((x) => now - x.at < 3600e3).length >= 200) return json({ error: "busy" }, 429);
      const item = { id: crypto.randomUUID().slice(0, 8), at: now, blob: await req.text() };
      list.push(item); while (list.length > 300) list.shift();
      await this.ctx.storage.put("results", list);
      return json({ ok: true, id: item.id });
    }
    if (url.pathname === "/results-list") return json((await this.ctx.storage.get("results")) || []);
    if (url.pathname === "/results-del") {
      let id = ""; try { id = String(JSON.parse(await req.text()).id || ""); } catch {}
      const list = ((await this.ctx.storage.get("results")) || []).filter((x) => x.id !== id);
      await this.ctx.storage.put("results", list);
      return json({ ok: true });
    }
    const role = url.searchParams.get("role") === "tutor" ? "tutor" : "student";
    const rm = url.pathname.match(/^\/room\/([a-z0-9-]{1,64})$/); if (rm) { this.room = rm[1]; await this.ctx.storage.put("room", rm[1]); }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ pid: crypto.randomUUID().slice(0, 12), role, name: role === "tutor" ? clean(url.searchParams.get("tn"), 40) : "", admitted: false, hello: false });
    return new Response(null, { status: 101, webSocket: client });
  }

  people() {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== 1) continue;
      const a = ws.deserializeAttachment();
      if (a && a.hello) out.push({ ws, a });
    }
    return out;
  }
  send(ws, msg) { try { ws.send(JSON.stringify(msg)); } catch {} }

  async lobbyOn() { const v = await this.ctx.storage.get("lobby"); return v !== false; }
  async admittedSet() {
    const m = (await this.ctx.storage.get("admitted")) || {};
    const now = Date.now(); let changed = false;
    for (const k of Object.keys(m)) if (now - m[k] > ADMIT_KEEP) { delete m[k]; changed = true; }
    if (changed) await this.ctx.storage.put("admitted", m);
    return m;
  }

  // everyone admitted sees the lesson; the tutor also sees who is waiting
  async broadcast() {
    const ppl = this.people();
    const lobby = await this.lobbyOn();
    const inLesson = ppl.filter((p) => p.a.admitted).map(({ a }) => ({ pid: a.pid, name: a.name, role: a.role, pub: a.pub || null, scr: a.scr || null, scrA: !!a.scrA, aud: a.aud || null, audT: a.audT || "", mic: !!a.mic, cam: !!a.cam, hand: !!a.hand }));
    const waiting = ppl.filter((p) => !p.a.admitted).map(({ a }) => ({ pid: a.pid, name: a.name }));
    const tutorHere = ppl.some((p) => p.a.role === "tutor");
    for (const { ws, a } of ppl) {
      if (a.admitted) this.send(ws, { t: "roster", you: a.pid, people: inLesson, ...(a.role === "tutor" ? { waiting, lobby } : {}) });
      else this.send(ws, { t: "wait", tutorHere });
    }
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 8000) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    const a = ws.deserializeAttachment();
    if (!a) return;
    const save = () => ws.serializeAttachment(a);

    if (m.t === "hello") {
      if (a.role !== "tutor") a.name = clean(m.name, 40) || "?";
      a.cid = clean(m.cid, 40);
      a.hello = true;
      const sid = (v) => typeof v === "string" ? v.slice(0, 128) : null;
      a.pub = sid(m.pub); a.scr = sid(m.scr); a.scrA = !!(a.scr && m.scrA); a.mic = !!m.mic; a.cam = !!m.cam; a.hand = !!m.hand;
      if (a.role === "tutor") { a.aud = sid(m.aud); a.audT = a.aud ? clean(m.audT, 80) : ""; }
      // the same browser again (a second tab, a reload, a stuck old connection): the older one goes
      if (a.cid) for (const p of this.people()) if (p.ws !== ws && p.a.cid === a.cid) {
        this.send(p.ws, { t: "replaced" });
        p.a.hello = false; p.ws.serializeAttachment(p.a);
        try { p.ws.close(4001, "replaced"); } catch {}
      }
      if (a.role === "tutor") a.admitted = true;
      else if (!(await this.lobbyOn())) a.admitted = true;
      else if (a.cid && (await this.admittedSet())[a.cid]) a.admitted = true;
      save();
      this.send(ws, { t: "you", pid: a.pid, role: a.role, admitted: a.admitted });
      if (a.admitted) this.sendInk(ws);
      return this.broadcast();
    }
    if (!a.hello) return;

    if (m.t === "pub") { a.pub = typeof m.sid === "string" ? m.sid.slice(0, 128) : null; save(); return this.broadcast(); }
    if (m.t === "scr") {
      const had = !!a.scr;
      a.scr = typeof m.sid === "string" ? m.sid.slice(0, 128) : null; a.scrA = !!(a.scr && m.audio); save();
      if (had && !a.scr && !this.people().some((p) => p.a.scr)) this.clearInk();
      return this.broadcast();
    }
    if (m.t === "aud" && a.role === "tutor") { a.aud = typeof m.sid === "string" ? m.sid.slice(0, 128) : null; a.audT = a.aud ? clean(m.title, 80) : ""; save(); return this.broadcast(); }
    // technical events from the browsers (no names): visible in Cloudflare → Workers → verba-live → Logs
    if (m.t === "log" && m.e && typeof m.e === "object") {
      a.logs = (a.logs || 0) + 1; save();
      if (a.logs <= 200) console.log(JSON.stringify({ room: this.room || "?", pid: a.pid, role: a.role, ...Object.fromEntries(Object.entries(m.e).slice(0, 8).map(([k, v]) => [String(k).slice(0, 20), typeof v === "string" ? v.slice(0, 120) : typeof v === "number" || typeof v === "boolean" ? v : null])) }));
      return;
    }
    if (m.t === "hp" && a.admitted && a.role !== "tutor") {
      const rx = {}; if (m.rx && typeof m.rx === "object") for (const k of Object.keys(m.rx).slice(0, 50)) rx[String(k).slice(0, 20)] = !!m.rx[k];
      for (const p of this.people()) if (p.a.role === "tutor") this.send(p.ws, { t: "hp", pid: a.pid, rx, blocked: !!m.blocked });
      return;
    }
    if (m.t === "ink" && a.admitted && m.op && typeof m.op === "object") {
      const o = m.op, num = (v) => typeof v === "number" && isFinite(v) ? Math.round(Math.min(1.5, Math.max(-0.5, v)) * 10000) / 10000 : 0;
      const col = typeof o.c === "string" && /^#[0-9a-fA-F]{6}$/.test(o.c) ? o.c : "#F1B93C";
      const id = clean(o.id, 40);
      let op = null;
      if (o.k === "s" && id && Array.isArray(o.p)) op = { k: "s", id, by: a.pid, c: col, p: o.p.slice(0, 400).map(num), e: !!o.e };
      else if (o.k === "t" && id) { const txt = clean(o.txt, 200); if (txt) op = { k: "t", id, by: a.pid, c: col, x: num(o.x), y: num(o.y), txt }; }
      else if (o.k === "u" && id) op = { k: "u", id, by: a.pid };
      else if (o.k === "x" && (a.role === "tutor" || a.scr)) { this.clearInk(); return; }
      if (!op) return;
      if (op.k === "u") this.ink = this.ink.filter((x) => !(x.id === op.id && x.by === a.pid));
      else if (this.ink.length < 5000) this.ink.push(op);
      for (const p of this.people()) if (p.a.admitted && p.ws !== ws) this.send(p.ws, { t: "ink", op });
      return;
    }
    if (m.t === "st") { a.mic = !!m.mic; a.cam = !!m.cam; a.hand = !!m.hand; save(); return this.broadcast(); }
    if (m.t === "chat" && a.admitted) {
      const text = clean(m.text, 500);
      if (!text) return;
      const msg = { t: "chat", from: a.name, role: a.role, text, at: Date.now() };
      for (const p of this.people()) if (p.a.admitted) this.send(p.ws, msg);
      return;
    }

    // tutor's buttons
    if (a.role !== "tutor") return;
    const target = (pid) => this.people().find((p) => p.a.pid === pid);
    if (m.t === "admit") {
      const list = m.pid === "*" ? this.people().filter((p) => !p.a.admitted) : [target(m.pid)].filter(Boolean);
      const adm = await this.admittedSet();
      for (const p of list) {
        p.a.admitted = true; p.ws.serializeAttachment(p.a);
        if (p.a.cid) adm[p.a.cid] = Date.now();
        this.send(p.ws, { t: "you", pid: p.a.pid, role: p.a.role, admitted: true });
        this.sendInk(p.ws);
      }
      await this.ctx.storage.put("admitted", adm);
      return this.broadcast();
    }
    if (m.t === "kick" || m.t === "deny") {
      const p = target(m.pid);
      if (!p || p.a.role === "tutor") return;
      if (p.a.cid) { const adm = await this.admittedSet(); delete adm[p.a.cid]; await this.ctx.storage.put("admitted", adm); }
      this.send(p.ws, { t: m.t === "kick" ? "kicked" : "denied" });
      try { p.ws.close(4000, m.t); } catch {}
      return this.broadcast();
    }
    if (m.t === "mute") {
      for (const p of this.people()) if (p.a.role !== "tutor" && (m.pid === "*" || p.a.pid === m.pid)) this.send(p.ws, { t: "mute" });
      return;
    }
    if (m.t === "lobby") { await this.ctx.storage.put("lobby", !!m.on); return this.broadcast(); }
  }

  async webSocketClose(ws) { try { ws.close(1000, "bye"); } catch {} await this.broadcast(); }
  async webSocketError() { await this.broadcast(); }
}
