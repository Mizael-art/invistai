// MOCK do Supabase Auth (GoTrue) + PostgREST mínimo — usado SOMENTE em testes e2e. Nunca em produção.
import http from "node:http";
import crypto from "node:crypto";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const uuid = (seed) => crypto.createHash("md5").update(seed).digest("hex").replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/, "$1-$2-4$3-8$4-$5");
const USERS = {
  "ok@teste.com": { id: "11111111-1111-4111-8111-111111111111", name: "Maria Teste" },
  "slow@teste.com": { id: "22222222-2222-4222-8222-222222222222", name: "Lento Teste", delay: 800 },
  "soft@teste.com": { id: uuid("soft"), name: "Soft Teste", unconfirmed: true },   // login liberado antes de confirmar o e-mail
  "auto@teste.com": { id: uuid("auto"), name: "Auto Teste" },                      // projeto com confirmação desativada
};
const created = new Map();
const pwOverride = new Map(), issued = new Map(), usedRecovery = new Set(), profiles = new Map(), prefsStore = new Map();
const favs = []; let favSeq = 0;
const notifs = []; let notifSeq = 0;
const addNotif = (userId, n) => { notifSeq++; notifs.push({ id: crypto.randomUUID(), user_id: userId, kind: n.kind || "welcome", category: n.category || "account", title: n.title ?? null, message: n.message ?? null, target: n.target ?? null, created_at: new Date(Date.now() + notifSeq).toISOString(), read_at: null, seq: notifSeq }); };
const subOf = (req) => { try { return JSON.parse(Buffer.from((req.headers.authorization || "").replace(/^Bearer /, "").split(".")[1], "base64url").toString()).sub; } catch { return null; } };
const DEFAULT_PROFILE = { name: "Maria Teste", phone: null, lang: null, theme: null };                                                          // contas criadas via /signup (pendentes de confirmação)
const lookup = (email) => USERS[email] || created.get(email) || (/^ok\d+@teste\.com$/.test(email) ? { id: uuid(email), name: "Maria Teste" } : undefined);
let lifetime = 3600, revoked = new Set(), refreshTokens = new Map(), invalidateAll = false;
const stats = { passwordCalls: {}, refreshCalls: 0, logouts: 0, userCalls: 0, signupCalls: {}, signups: [], resends: [], verifies: 0, recovers: [], passwordUpdates: [], logoutScopes: [], profileWrites: [], prefWrites: [], favoriteWrites: [], favoriteDeletes: [] };
const metaOf = new Map();
const userObj = (email, u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email, email_confirmed_at: u.unconfirmed || u.pending ? null : new Date().toISOString(), user_metadata: { name: u.name, ...(u.phone ? { phone: u.phone } : {}), ...(metaOf.get(email) ?? {}) }, app_metadata: {}, identities: [{ id: u.id, provider: "email" }], created_at: new Date().toISOString() });
const idEmail = new Map();
const session = (email) => {
  const u = lookup(email); idEmail.set(u.id, email); const now = Math.floor(Date.now() / 1000), exp = now + lifetime;
  const access = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: u.id, email, aud: "authenticated", role: "authenticated", iat: now, exp, jti: crypto.randomUUID() })}.sig`;
  const refresh = crypto.randomUUID(); refreshTokens.set(refresh, email); (issued.get(email) || issued.set(email, new Set()).get(email)).add(access);
  return { access_token: access, token_type: "bearer", expires_in: lifetime, expires_at: exp, refresh_token: refresh, user: userObj(email, u) };
};
// ----- Etapa 1: assinaturas/cota (espelha as regras das migrações 10/11; a lógica SQL real é testada no PGlite) -----
const BILLING_SECRET = "test-billing-secret-0123456789abcdef-0123";
const grants = new Map(); // user_id -> { plan_id, expires_at, note }
const subs = new Map(), payments = [], subEvents = [], aiUsage = new Map(), webhookEvents = new Set();
const coinsOf = new Map(), refOf = new Map(), CRED = { free: [50, null], pro: [400, 1600], max: [800, 4000] }; const isMax = (uid) => !!uid && (curPlan(uid) === "max" || admins.has(uid));
const paidPlan = (uid) => { const s = subs.get(uid); return s && ["pro", "max"].includes(s.plan_id) && ["active", "trialing", "past_due"].includes(s.status) && (!s.current_period_end || new Date(s.current_period_end) > new Date()) ? s.plan_id : "free"; };
const liveGrant = (uid) => { const g = grants.get(uid); return g && (!g.expires_at || new Date(g.expires_at) > new Date()) ? g : null; };
const RANK = { free: 0, pro: 1, max: 2 };
const curPlan = (uid) => { const p = paidPlan(uid), g = liveGrant(uid); return g && RANK[g.plan_id] > RANK[p] ? g.plan_id : p; };
const subRow = (uid) => subs.get(uid) || { plan_id: "free", status: "none", provider: null, provider_customer_id: null, provider_subscription_id: null, started_at: null, current_period_start: null, current_period_end: null, cancel_at_period_end: false, canceled_at: null, updated_at: new Date().toISOString() };
const aiTables = { ai_conversations: [], ai_messages: [] }; let aiSeq = 0; const aiRpc = [];
const admins = new Set(); const vipCalls = []; const vipEvents = []; const audit = []; let evSeq = 0;
const train = { instructions: '', instructions_updated_at: null, docs: [], examples: [] };
const brokers = []; const bkOrders = [];
// ----- Achador de calls (espelha a migração 17; a lógica SQL real é testada no PGlite) -----
const finder = { signals: [], runs: [], alerts: new Map(), push: [] };
const canFinder = (uid) => !!uid && (["pro", "max"].includes(curPlan(uid)) || admins.has(uid));
const resetBilling = () => { finder.signals.length = 0; finder.runs.length = 0; finder.alerts.clear(); finder.push.length = 0; grants.clear(); brokers.length = 0; bkOrders.length = 0; train.instructions = ''; train.instructions_updated_at = null; train.docs.length = 0; train.examples.length = 0; admins.clear(); vipCalls.length = 0; vipEvents.length = 0; audit.length = 0; aiTables.ai_conversations.length = 0; aiTables.ai_messages.length = 0; aiRpc.length = 0; subs.clear(); payments.length = 0; subEvents.length = 0; aiUsage.clear(); webhookEvents.clear(); };
const cmDb = async () => { const { PGlite } = await import("@electric-sql/pglite"), fs = await import("node:fs"), dir = new URL("..", import.meta.url), db = new PGlite(); await db.exec(fs.readFileSync(new URL("tests/db/supabase-shim.sql", dir), "utf8")); for (const f of fs.readdirSync(new URL("supabase/migrations", dir)).filter((x) => x.endsWith(".sql")).sort()) await db.exec(fs.readFileSync(new URL(`supabase/migrations/${f}`, dir), "utf8")); if (process.env.BILLING_DB_SECRET) await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [process.env.BILLING_DB_SECRET]); globalThis.__cmdb = db; if (process.env.CM_SEED) await db.exec(process.env.CM_SEED); return db; };
const readBody = (req) => new Promise((r) => { let d = ""; req.on("data", (c) => (d += c)); req.on("end", () => { try { r(JSON.parse(d || "{}")); } catch { r({}); } }); });
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x"), send = (c, b, h = {}) => { res.writeHead(c, { "content-type": "application/json", ...h }); res.end(b === undefined ? "" : JSON.stringify(b)); };
  if (u.pathname === "/__stats") return send(200, stats);
  if (u.pathname === "/__favs") return send(200, favs);
  if (u.pathname === "/__notifs") return send(200, notifs);
  if (u.pathname === "/__notify") {           // simula o sistema/trigger criando notificações (somente testes)
    const us = lookup((u.searchParams.get("email") || "").toLowerCase()); if (!us) return send(404, {});
    const n = +(u.searchParams.get("n") || 1); for (let i = 0; i < n; i++) addNotif(us.id, { kind: u.searchParams.get("kind") || "welcome", category: u.searchParams.get("category") || "account", target: u.searchParams.has("target") ? u.searchParams.get("target") : "/perfil", title: u.searchParams.get("title"), message: u.searchParams.get("message") });
    return send(200, { ok: true });
  }
  if (u.pathname === "/__lifetime") { lifetime = +(u.searchParams.get("s") || 3600); return send(200, { lifetime }); }
  if (u.pathname === "/__invalidate") { invalidateAll = true; refreshTokens.clear(); return send(200, { ok: true }); }
  if (u.pathname === "/__confirm") { const c = created.get(u.searchParams.get("email")); if (c) c.pending = false; return send(200, { ok: !!c }); }
  if (u.pathname === "/__set_admin") { const us = lookup((u.searchParams.get("email") || "").toLowerCase()); if (!us) return send(404, {}); admins.add(us.id); return send(200, { ok: true }); }
  if (u.pathname === "/__calls") return send(200, { calls: vipCalls, events: vipEvents, audit, notifs: notifs.filter((n) => n.kind === "vip_call") });
  if (u.pathname === "/__brokers") return send(200, brokers);
  if (u.pathname === "/__finder_push") { const uid = lookup(u.searchParams.get("email"))?.id; finder.push.push({ id: crypto.randomUUID(), user_id: uid, endpoint: u.searchParams.get("endpoint"), p256dh: u.searchParams.get("p256dh"), auth: u.searchParams.get("auth"), created_at: new Date().toISOString() }); return send(200, finder.push.length); }
  if (u.pathname === "/__finder") return send(200, { signals: finder.signals, runs: finder.runs, alerts: [...finder.alerts.entries()], push: finder.push, notifs: notifs.filter((n) => n.kind.startsWith("call_signal")) });
  if (u.pathname === "/__train") return send(200, train);
  if (u.pathname === "/__ai") return send(200, { ...aiTables, rpc: aiRpc });
  if (u.pathname === "/__coins") { const us = lookup((u.searchParams.get("email") || "").toLowerCase()); if (!us) return send(404, {}); coinsOf.set(us.id, +u.searchParams.get("n")); return send(200, { ok: true }); }
  if (u.pathname === "/__ai_usage") { const us = lookup((u.searchParams.get("email") || "").toLowerCase()); if (!us) return send(404, {}); aiUsage.set(us.id, +(u.searchParams.get("used") || 0)); return send(200, { ok: true }); }
  if (u.pathname === "/__billing") return send(200, { subs: Object.fromEntries(subs), payments, subEvents, aiUsage: Object.fromEntries(aiUsage), webhookEvents: [...webhookEvents] });
  if (u.pathname === "/__demo_state") { const us = lookup((u.searchParams.get("email") || "").toLowerCase()), r = us && (globalThis.__demo ||= new Map()).get(us.id); if (!r) return send(404, {}); Object.assign(r.state, await readBody(req)); r.version++; return send(200, { ok: true }); }
  if (u.pathname === "/__set_plan") { const us = lookup((u.searchParams.get("email") || "").toLowerCase()); if (!us) return send(404, {}); const plan = u.searchParams.get("plan") || "free"; subs.set(us.id, { ...subRow(us.id), plan_id: plan, status: plan === "free" ? "none" : (u.searchParams.get("status") || "active"), current_period_end: u.searchParams.get("end") || new Date(Date.now() + 30 * 864e5).toISOString() }); return send(200, { ok: true }); }
  if (u.pathname === "/__reset") { resetBilling(); invalidateAll = false; revoked = new Set(); refreshTokens = new Map(); created.clear(); lifetime = 3600; pwOverride.clear(); issued.clear(); usedRecovery.clear(); stats.passwordCalls = {}; stats.signupCalls = {}; stats.signups = []; stats.resends = []; stats.recovers = []; stats.passwordUpdates = []; stats.logoutScopes = []; stats.profileWrites = []; stats.prefWrites = []; profiles.clear(); prefsStore.clear(); favs.length = 0; favSeq = 0; notifs.length = 0; notifSeq = 0; stats.favoriteWrites = []; stats.favoriteDeletes = []; stats.refreshCalls = stats.logouts = stats.userCalls = stats.verifies = 0; return send(200, { ok: true }); }
  if (u.pathname === "/auth/v1/token" && req.method === "POST") {
    const gt = u.searchParams.get("grant_type"), body = await readBody(req);
    if (gt === "password") {
      const email = String(body.email || "").toLowerCase(); stats.passwordCalls[email] = (stats.passwordCalls[email] || 0) + 1;
      if (email === "rate@teste.com") return send(429, { code: 429, error_code: "over_request_rate_limit", msg: "Request rate limit reached" });
      if (email === "down@teste.com") return send(500, { code: 500, error_code: "unexpected_failure", msg: "boom" });
      if (email === "unconf@teste.com") return send(400, { code: 400, error_code: "email_not_confirmed", msg: "Email not confirmed" });
      const user = lookup(email), okPw = user && (pwOverride.has(email) ? body.password === pwOverride.get(email) : user.password ? body.password === user.password : body.password === "Senha@123");
      if (!user || !okPw) return send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      if (user.pending) return send(400, { code: 400, error_code: "email_not_confirmed", msg: "Email not confirmed" });
      if (user.delay) await new Promise((r) => setTimeout(r, user.delay));
      return send(200, session(email));
    }
    if (gt === "refresh_token") {
      stats.refreshCalls++; const email = refreshTokens.get(body.refresh_token);
      if (!email || invalidateAll) return send(400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token: Refresh Token Not Found" });
      refreshTokens.delete(body.refresh_token); return send(200, session(email));
    }
    return send(400, { code: 400, error_code: "validation_failed", msg: "unsupported grant" });
  }
  if (u.pathname === "/auth/v1/signup" && req.method === "POST") {
    const body = await readBody(req), email = String(body.email || "").toLowerCase(), meta = body.data || {};
    stats.signupCalls[email] = (stats.signupCalls[email] || 0) + 1;
    stats.signups.push({ email, name: meta.name, phone: meta.phone, passwordLength: String(body.password || "").length, redirectTo: u.searchParams.get("redirect_to") });
    if (email === "exists@teste.com") return send(422, { code: 422, error_code: "user_already_exists", msg: "User already registered" });
    if (email === "dupe@teste.com") return send(200, { id: uuid("dupe"), aud: "authenticated", role: "authenticated", email, identities: [], user_metadata: {}, app_metadata: {}, created_at: new Date().toISOString() });
    if (email === "weakserver@teste.com") return send(422, { code: 422, error_code: "weak_password", msg: "Password is known to be weak and easy to guess", weak_password: { reasons: ["pwned"] } });
    if (email === "smtpfail@teste.com") return send(500, { code: 500, error_code: "unexpected_failure", msg: "Error sending confirmation email" });
    if (email === "rate@teste.com") return send(429, { code: 429, error_code: "over_email_send_rate_limit", msg: "Email rate limit exceeded" });
    if (email === "down@teste.com") return send(500, { code: 500, error_code: "unexpected_failure", msg: "boom" });
    if (email === "auto@teste.com" || email === "soft@teste.com") return send(200, session(email));
    if (email === "slowreg@teste.com") await new Promise((r) => setTimeout(r, 800));
    const nu = { id: uuid(email + Date.now()), name: meta.name, phone: meta.phone, password: body.password, pending: true }; created.set(email, nu); addNotif(nu.id, { kind: "welcome", category: "account", target: "/perfil" });
    return send(200, { ...userObj(email, nu), confirmation_sent_at: new Date().toISOString() });
  }
  if (u.pathname === "/auth/v1/resend" && req.method === "POST") {
    const body = await readBody(req), email = String(body.email || "").toLowerCase(); stats.resends.push(email);
    if (email === "rate@teste.com") return send(429, { code: 429, error_code: "over_email_send_rate_limit", msg: "Email rate limit exceeded" });
    return send(200, { message_id: crypto.randomUUID() });
  }
  if (u.pathname === "/auth/v1/verify" && req.method === "POST") {
    const body = await readBody(req); stats.verifies++;
    if (body.type === "recovery") {
      const m = /^recovery-hash(?:-(\d+))?$/.exec(body.token_hash || ""); if (!m || usedRecovery.has(body.token_hash)) return send(403, { code: 403, error_code: "otp_expired", msg: "Email link is invalid or has expired" });
      usedRecovery.add(body.token_hash); return send(200, session(m[1] ? `ok${m[1]}@teste.com` : "ok@teste.com"));
    }
    if (body.token_hash === "valid-hash") return send(200, session("ok@teste.com"));
    return send(403, { code: 403, error_code: "otp_expired", msg: "Email link is invalid or has expired" });
  }
  if (u.pathname === "/auth/v1/recover" && req.method === "POST") {
    const body = await readBody(req), email = String(body.email || "").toLowerCase(); stats.recovers.push(email); stats.recoverRedirects = [...(stats.recoverRedirects || []), u.searchParams.get("redirect_to") ?? body.redirect_to ?? null];
    if (email === "rate@teste.com") return send(429, { code: 429, error_code: "over_email_send_rate_limit", msg: "Email rate limit exceeded" });
    if (email === "smtpfail@teste.com") return send(500, { code: 500, error_code: "unexpected_failure", msg: "Error sending recovery email" });
    if (email === "down@teste.com") return send(500, { code: 500, error_code: "unexpected_failure", msg: "boom" });
    if (email === "slowrec@teste.com") await new Promise((r) => setTimeout(r, 800));
    return send(200, {});                                   // igual para e-mails existentes e inexistentes
  }
  if (u.pathname === "/auth/v1/user") {
    stats.userCalls++;
    const tok = (req.headers.authorization || "").replace(/^Bearer /, ""), parts = tok.split(".");
    try {
      const pl = JSON.parse(Buffer.from(parts[1], "base64url").toString());
      if (invalidateAll || revoked.has(tok) || pl.exp * 1000 < Date.now()) throw new Error("bad");
      const email = pl.email, us = lookup(email);
      if (req.method === "PUT") {
        const body = await readBody(req), cur = pwOverride.get(email) ?? us.password ?? "Senha@123";
        if (body.password === "Weak@123") return send(422, { code: 422, error_code: "weak_password", msg: "Password is known to be weak and easy to guess", weak_password: { reasons: ["pwned"] } });
        if (body.password === cur) return send(422, { code: 422, error_code: "same_password", msg: "New password should be different from the old password." });
        if (body.password) { pwOverride.set(email, body.password); stats.passwordUpdates.push(email); } if (body.data) metaOf.set(email, { ...(metaOf.get(email) ?? {}), ...body.data });
      }
      return send(200, userObj(email, us));
    } catch { return send(401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" }); }
  }
  if (u.pathname === "/auth/v1/logout") {
    stats.logouts++; const tok = (req.headers.authorization || "").replace(/^Bearer /, ""), scope = u.searchParams.get("scope") || "global"; stats.logoutScopes.push(scope); if (scope !== "others") revoked.add(tok);
    if (scope === "others") { try { const em = JSON.parse(Buffer.from(tok.split(".")[1], "base64url").toString()).email; for (const t of issued.get(em) || []) if (t !== tok) revoked.add(t); for (const [rt, e2] of [...refreshTokens]) if (e2 === em) refreshTokens.delete(rt); } catch {} }
    if (scope === "global") { try { const em = JSON.parse(Buffer.from(tok.split(".")[1], "base64url").toString()).email; for (const t of issued.get(em) || []) revoked.add(t); for (const [rt, e2] of [...refreshTokens]) if (e2 === em) refreshTokens.delete(rt); } catch {} }
    return send(204);
  }
  const eq = (col) => { const v = u.searchParams.get(col); return v && v.startsWith("eq.") ? v.slice(3) : null; };
  const wantsObject = (req.headers.accept || "").includes("vnd.pgrst.object");
  if (u.pathname === "/rest/v1/profiles") {
    if (req.method === "GET") { const id = eq("id"), row = profiles.get(id) || DEFAULT_PROFILE; return send(200, wantsObject ? row : [row]); }
    if (req.method === "POST" || req.method === "PATCH") {
      const body = await readBody(req); for (const b of Array.isArray(body) ? body : [body]) { const id = b.id || eq("id"); profiles.set(id, { ...(profiles.get(id) || DEFAULT_PROFILE), ...b }); stats.profileWrites.push(b); }
      return send(201);
    }
  }
  if (u.pathname === "/rest/v1/favorites") {                       // simula as políticas RLS: só o dono (sub do JWT) lê/insere/apaga
    const sub = subOf(req);
    if (req.method === "GET") {
      let rows = favs.filter((f) => f.user_id === sub); const t = eq("item_type"), ii = eq("item_id");
      if (t) rows = rows.filter((f) => f.item_type === t); if (ii) rows = rows.filter((f) => f.item_id === ii);
      if ((u.searchParams.get("order") || "").startsWith("created_at.desc")) rows = [...rows].sort((a, b) => b.seq - a.seq);
      const lim = +(u.searchParams.get("limit") || 0); if (lim) rows = rows.slice(0, lim);
      return send(200, rows.map(({ seq, ...r }) => r));
    }
    if (req.method === "POST") {
      const body = await readBody(req);
      for (const b of Array.isArray(body) ? body : [body]) {
        if (!sub || b.user_id !== sub) return send(403, { code: "42501", message: 'new row violates row-level security policy for table "favorites"' });
        if (!favs.some((f) => f.user_id === b.user_id && f.item_type === b.item_type && f.item_id === b.item_id)) { favs.push({ ...b, created_at: new Date(Date.now() + favSeq).toISOString(), seq: ++favSeq }); stats.favoriteWrites.push({ type: b.item_type, id: b.item_id, metadata: b.metadata }); }
      }
      return send(201);
    }
    if (req.method === "DELETE") {
      const t = eq("item_type"), ii = eq("item_id");
      for (let i = favs.length - 1; i >= 0; i--) { const f = favs[i]; if (f.user_id === sub && (!t || f.item_type === t) && (!ii || f.item_id === ii)) { favs.splice(i, 1); stats.favoriteDeletes.push({ type: f.item_type, id: f.item_id }); } }
      return send(204);
    }
  }
  if (u.pathname === "/rest/v1/notifications") {                   // RLS simulada: o usuário só vê/atualiza as próprias; não há INSERT/DELETE
    const sub = subOf(req);
    const filt = (rows) => { let r = rows.filter((x) => x.user_id === sub); const c = eq("category"), i = eq("id"), uid = eq("user_id");
      if (uid) r = r.filter((x) => x.user_id === uid); if (c) r = r.filter((x) => x.category === c); if (i) r = r.filter((x) => x.id === i);
      if (u.searchParams.get("read_at") === "is.null") r = r.filter((x) => x.read_at === null);
      const ca = u.searchParams.get("created_at"); if (ca && ca.startsWith("gt.")) r = r.filter((x) => x.created_at > ca.slice(3));
      const cin = u.searchParams.get("category"); if (cin && cin.startsWith("in.(")) { const cs = cin.slice(4, -1).split(","); r = r.filter((x) => cs.includes(x.category)); }
      if (u.searchParams.get("title") === "not.is.null") r = r.filter((x) => x.title !== null);
      const inIds = u.searchParams.get("id"); if (inIds && inIds.startsWith("in.(")) { const ids = inIds.slice(4, -1).split(",").map((v) => v.replace(/"/g, "")); r = r.filter((x) => ids.includes(x.id)); }
      return r; };
    if (req.method === "GET" || req.method === "HEAD") {
      let rows = filt(notifs); if ((u.searchParams.get("order") || "").startsWith("created_at.desc")) rows = [...rows].sort((a, b) => b.seq - a.seq);
      if ((u.searchParams.get("order") || "").startsWith("created_at.asc")) rows = [...rows].sort((a, b) => a.seq - b.seq);
      const total = rows.length, off = +(u.searchParams.get("offset") || 0), lim = u.searchParams.has("limit") ? +u.searchParams.get("limit") : total;
      const page = rows.slice(off, off + lim).map(({ seq, user_id, ...r }) => r);
      const h = { "content-range": `${page.length ? off : "*"}${page.length ? "-" + (off + page.length - 1) : ""}/${total}` };
      if (req.method === "HEAD") { res.writeHead(200, { "content-type": "application/json", ...h }); return res.end(); }
      return send(200, page, h);
    }
    if (req.method === "PATCH") {
      const body = await readBody(req); const keys = Object.keys(body);
      if (keys.some((k) => k !== "read_at")) return send(403, { code: "42501", message: "permission denied for table notifications" });   // grant update (read_at)
      for (const x of filt(notifs)) x.read_at = body.read_at; return send(204);
    }
    if (req.method === "POST" || req.method === "DELETE") return send(403, { code: "42501", message: 'new row violates row-level security policy for table "notifications"' });
  }
  if (u.pathname === "/rest/v1/user_preferences") {
    if (req.method === "GET") { const row = prefsStore.get(eq("user_id")); return row ? send(200, wantsObject ? row : [row]) : wantsObject ? send(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: "The result contains 0 rows", hint: null }) : send(200, []); }
    if (req.method === "POST" || req.method === "PATCH") { const body = await readBody(req); for (const b of Array.isArray(body) ? body : [body]) { const id = b.user_id || eq("user_id"); prefsStore.set(id, { news_categories: [], notification_categories: [], ...(prefsStore.get(id) || {}), ...b }); stats.prefWrites.push(b); } return send(201); }
  }
  if (u.pathname === "/rest/v1/plan_grants") { if (req.method !== "GET") return send(403, { code: "42501", message: "permission denied" }); const sub = subOf(req), id = eq("user_id"); const g = sub && id === sub ? grants.get(sub) : null;
    if ((u.searchParams.get("select") || "*").split(",").some((c) => !["user_id", "plan_id", "expires_at", "granted_at"].includes(c))) return send(403, { code: "42501", message: "permission denied for table plan_grants" });
    const row = g ? { user_id: sub, plan_id: g.plan_id, expires_at: g.expires_at, granted_at: g.granted_at } : null; return row ? send(200, wantsObject ? row : [row]) : wantsObject ? send(406, { code: "PGRST116" }) : send(200, []); }
  if (u.pathname === "/rest/v1/subscriptions" && req.method === "GET") { const sub = subOf(req), id = eq("user_id"); if (!sub || id !== sub) return wantsObject ? send(406, { code: "PGRST116" }) : send(200, []); const row = subRow(sub); return send(200, wantsObject ? row : [row]); }
  if (["/rest/v1/subscriptions", "/rest/v1/subscription_payments", "/rest/v1/subscription_events", "/rest/v1/ai_usage"].includes(u.pathname) && req.method !== "GET") return send(403, { code: "42501", message: "permission denied" });
  if (u.pathname === "/rest/v1/subscription_payments" && req.method === "GET") { const sub = subOf(req); return send(200, payments.filter((p) => p.user_id === sub).slice().reverse().map(({ user_id, ...r }) => r)); }
  if (u.pathname === "/rest/v1/subscription_events" && req.method === "GET") { const sub = subOf(req); return send(200, subEvents.filter((p) => p.user_id === sub).slice().reverse().map(({ user_id, ...r }) => r)); }
  if (["referral_me", "referral_apply", "referral_exists", "credits_reset"].some((x) => u.pathname === `/rest/v1/rpc/${x}`)) {   // indicação: a regra de verdade é testada no PGlite
    const fn = u.pathname.split("/").pop(), b = await readBody(req), sub = subOf(req), bad = (m) => send(400, { code: "22023", message: m }); if (fn === "referral_exists") return send(200, b.p_code === "AMIGO2"); if (!sub) return send(401, { code: "28000", message: "not_authenticated" });
    if (fn === "referral_me") return send(200, { code: "K7M2PQ", coins: coinsOf.get(sub) ?? 0, used: 0, invited: 4, paid: 1, can_add: !refOf.has(sub) }); if (fn === "referral_apply") { if (b.p_code.toUpperCase() !== "AMIGO2") return bad("bad_code"); refOf.set(sub, 1); return send(200, null); }
    if (!(aiUsage.get(sub) || 0)) return bad("full"); if (!(coinsOf.get(sub) > 0)) return bad("no_coins"); coinsOf.set(sub, coinsOf.get(sub) - 1); aiUsage.set(sub, 0); return send(200, {});
  }
  if (u.pathname === "/rest/v1/rpc/ai_credits" || u.pathname === "/rest/v1/rpc/ai_spend") {   // aiUsage guarda créditos gastos hoje (= na semana, no teste)
    const sub = subOf(req); if (!sub) return send(401, { code: "28000", message: "not_authenticated" });
    const p = curPlan(sub), [d, w] = CRED[p], view = (n) => ({ plan: p, day_used: n, day_max: d, day_left: Math.max(d - n, 0), week_used: n, week_max: w, week_left: w === null ? null : Math.max(w - n, 0), left: Math.max(Math.min(d - n, w === null ? Infinity : w - n), 0), coins: coinsOf.get(sub) ?? 0 }), used = aiUsage.get(sub) || 0;
    if (u.pathname.endsWith("credits")) return send(200, view(used)); const cost = { message: 10, analysis: 30, bot: 50 }[(await readBody(req)).p_kind]; if (!cost) return send(400, { code: "22023", message: "invalid" });
    if (view(used).left < cost) return send(200, { ...view(used), allowed: false }); aiUsage.set(sub, used + cost); return send(200, { ...view(used + cost), allowed: true });
  }
  // ----- Etapa 2: conversas/mensagens da IA (RLS simulada: só as próprias; mensagens só alteram `saved`) -----
  const aiT = u.pathname.match(/^\/rest\/v1\/(ai_conversations|ai_messages)$/);
  if (aiT) {
    const tbl = aiTables[aiT[1]], sub = subOf(req); if (!sub) return send(401, { code: "42501", message: "permission denied" });
    const filters = [...u.searchParams.entries()].filter(([k, v]) => !["select", "order", "limit", "offset"].includes(k) && v.startsWith("eq.")).map(([k, v]) => [k, v.slice(3)]);
    const match = (r) => r.user_id === sub && filters.every(([k, v]) => String(r[k]) === v);
    const prefer = req.headers.prefer || ""; const rep = prefer.includes("return=representation");
    const cols = (u.searchParams.get("select") || "*").split(",").map((c) => c.trim());
    const pick = (r) => (cols[0] === "*" ? (({ seq, ...x }) => x)(r) : Object.fromEntries(cols.map((c) => [c, r[c]])));
    const out = (rows, code = 200) => wantsObject ? (rows.length === 1 ? send(code, pick(rows[0])) : send(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${rows.length} rows` })) : send(code, rows.map(pick));
    if (req.method === "GET") {
      let rows = tbl.filter(match); const o = u.searchParams.get("order") || "";
      if (o) { const [col, dir] = o.split("."); rows = [...rows].sort((a, b) => (a[col] === b[col] ? a.seq - b.seq : a[col] < b[col] ? -1 : 1) * (dir === "desc" ? -1 : 1)); }
      const lim = +(u.searchParams.get("limit") || 0); if (lim) rows = rows.slice(0, lim); return out(rows);
    }
    if (req.method === "POST") {
      const body = await readBody(req); const created = [];
      for (const b of Array.isArray(body) ? body : [body]) {
        const row = { ...b, user_id: b.user_id ?? sub };
        if (row.user_id !== sub) return send(403, { code: "42501", message: "new row violates row-level security policy" });
        if (aiT[1] === "ai_messages") { if (!aiTables.ai_conversations.some((c) => c.id === row.conversation_id && c.user_id === sub)) return send(403, { code: "42501", message: "new row violates row-level security policy" }); if (!["user", "assistant"].includes(row.role)) return send(400, { code: "23514" }); row.blocks ??= []; row.saved ??= false; }
        else row.title ??= "Nova conversa";
        const now = new Date(Date.now() + aiSeq).toISOString(); Object.assign(row, { id: crypto.randomUUID(), created_at: now, updated_at: now, seq: ++aiSeq }); tbl.push(row); created.push(row);
      }
      return rep ? out(created, 201) : send(201);
    }
    if (req.method === "PATCH") {
      const body = await readBody(req); const allowed = aiT[1] === "ai_messages" ? ["saved"] : ["title", "updated_at"];
      if (Object.keys(body).some((k) => !allowed.includes(k))) return send(403, { code: "42501", message: "permission denied" });
      const rows = tbl.filter(match); rows.forEach((r) => Object.assign(r, body)); return rep ? out(rows) : send(204);
    }
    if (req.method === "DELETE") {
      const rows = tbl.filter(match); for (const r of rows) { tbl.splice(tbl.indexOf(r), 1); if (aiT[1] === "ai_conversations") for (let i = aiTables.ai_messages.length - 1; i >= 0; i--) if (aiTables.ai_messages[i].conversation_id === r.id) aiTables.ai_messages.splice(i, 1); }
      return rep ? out(rows) : send(204);
    }
  }
  if (u.pathname === "/rest/v1/rpc/ai_refund" || u.pathname === "/rest/v1/rpc/ai_log_request") {
    const b = await readBody(req), sub = subOf(req); if (b.secret !== BILLING_SECRET) return send(403, { code: "42501", message: "billing_forbidden" });
    aiRpc.push({ fn: u.pathname.split("/").pop(), user: sub, ...Object.fromEntries(Object.entries(b).filter(([k]) => k !== "secret")) });
    if (u.pathname.endsWith("ai_refund") && sub) aiUsage.set(sub, Math.max((aiUsage.get(sub) || 0) - ({ analysis: 30, bot: 50 }[b.p_kind] ?? 10), 0));
    return send(200, null);
  }
  if (["/rest/v1/call_signals", "/rest/v1/finder_runs"].includes(u.pathname)) {
    const sub = subOf(req); if (!sub) return send(401, { code: "42501" }); if (req.method !== "GET") return send(403, { code: "42501" });
    if (!canFinder(sub)) return send(200, wantsObject ? null : []);
    if (u.pathname.endsWith("finder_runs")) return send(200, [...finder.runs].reverse().slice(0, +(u.searchParams.get("limit") || 50)));
    const st = u.searchParams.get("status") || ""; const gte = (u.searchParams.get("created_at") || "").replace(/^gte\./, "");
    let rows = finder.signals.filter((r) => (st.startsWith("eq.") ? r.status === st.slice(3) : st.startsWith("neq.") ? r.status !== st.slice(4) : true) && (!gte || r.created_at >= gte));
    rows = [...rows].sort((a, b) => ((b.closed_at || b.created_at) > (a.closed_at || a.created_at) ? 1 : -1)); return send(200, rows.slice(0, +(u.searchParams.get("limit") || 100)));
  }
  if (u.pathname === "/rest/v1/finder_alerts") {
    const sub = subOf(req); if (!sub) return send(401, { code: "42501" });
    if (req.method === "GET") { const a = finder.alerts.get(sub); return wantsObject ? (a ? send(200, a) : send(406, { code: "PGRST116" })) : send(200, a ? [a] : []); }
    if (req.method === "POST") { const b = await readBody(req); const row = Array.isArray(b) ? b[0] : b; if (row.user_id !== sub) return send(403, { code: "42501" });
      if (row.min_quality < 55 || row.min_quality > 100) return send(400, { code: "23514" }); finder.alerts.set(sub, { inapp: !!row.inapp, push: !!row.push, min_quality: row.min_quality }); return send(201, null); }
    return send(403, { code: "42501" });
  }
  if (u.pathname === "/rest/v1/push_subscriptions") {
    const sub = subOf(req); if (!sub) return send(401, { code: "42501" });
    const mine = finder.push.filter((p) => p.user_id === sub);
    if (req.method === "GET") return send(200, mine.map(({ id, endpoint, created_at }) => ({ id, endpoint, created_at })));
    if (req.method === "POST") { const b = await readBody(req); if (b.user_id !== sub || !/^https?:\/\//.test(b.endpoint)) return send(403, { code: "42501" }); finder.push.push({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...b }); return send(201, null); }
    if (req.method === "DELETE") { const id = (u.searchParams.get("id") || "").replace(/^eq\./, ""), ep = (u.searchParams.get("endpoint") || "").replace(/^eq\./, "");
      for (const p of mine) if ((id && p.id === id) || (ep && p.endpoint === decodeURIComponent(ep))) finder.push.splice(finder.push.indexOf(p), 1); return send(204); }
    return send(403, { code: "42501" });
  }
  if (u.pathname.startsWith("/rest/v1/rpc/finder_")) {
    const b = await readBody(req), fn = u.pathname.slice("/rest/v1/rpc/".length); if (b.secret !== BILLING_SECRET) return send(403, { code: "42501", message: "billing_forbidden" });
    const notifyAll = (q, n) => { for (const uid of new Set([...subs.keys(), ...grants.keys(), ...admins])) { const a = finder.alerts.get(uid) ?? { inapp: true, min_quality: 60 }; if (a.inapp && q >= a.min_quality && canFinder(uid)) addNotif(uid, n); } };
    if (fn === "finder_state") return send(200, finder.signals.filter((r) => r.status === "active").map(({ id, symbol, side, stop, targets, targets_hit, created_at, confirm_at, expires_at, checked_at }) => ({ id, symbol, side, stop, targets, targets_hit, created_at, confirm_at, expires_at, checked_at })));
    if (fn === "finder_insert") { const p = b.p; if (finder.signals.some((r) => r.symbol === p.symbol && r.status === "active")) return send(200, null);
      if (finder.signals.some((r) => r.symbol === p.symbol && r.side === p.side && r.setup === p.setup && r.confirm_at === p.confirm_at)) return send(200, null);
      const long = p.side === "long"; if (long ? !(p.stop < p.entry && p.targets[0] > p.entry) : !(p.stop > p.entry && p.targets[0] < p.entry)) return send(400, { code: "23514" });
      const now = new Date(); const row = { id: crypto.randomUUID(), ...p, created_at: now.toISOString(), expires_at: new Date(+now + 72 * 36e5).toISOString(), status: "active", targets_hit: 0, exit_price: null, last_price: p.entry, checked_at: now.toISOString(), closed_at: null, vip_call_id: null };
      finder.signals.push(row); notifyAll(p.quality, { kind: "call_signal", category: "market", title: `Achador: ${long ? "COMPRA" : "VENDA"} ${p.display} confirmado`, message: `Entrada ${p.entry} · Stop ${p.stop} · Alvo ${p.targets[p.targets.length - 1]} · R:R ${p.rr}`, target: `/achador?s=${row.id}` });
      return send(200, row.id); }
    if (fn === "finder_update") { const r = finder.signals.find((x) => x.id === b.p_id); if (!r || r.status !== "active") return send(200, null);
      Object.assign(r, { status: b.p_status, targets_hit: Math.max(r.targets_hit, Math.min(b.p_targets_hit || 0, r.targets.length)), exit_price: b.p_status !== "active" ? b.p_exit : null, last_price: b.p_last ?? r.last_price, checked_at: new Date().toISOString(), closed_at: b.p_status !== "active" ? new Date().toISOString() : null });
      if (["target", "partial", "stopped"].includes(b.p_status)) notifyAll(r.quality, { kind: "call_signal_result", category: "market", title: `Achador: ${r.side === "long" ? "COMPRA" : "VENDA"} ${r.display} — ${b.p_status === "target" ? "alvo final atingido" : b.p_status === "partial" ? "alvo(s) e depois stop" : "stop atingido"}`, target: `/achador?s=${r.id}` });
      return send(200, null); }
    if (fn === "finder_push_targets") return send(200, finder.push.filter((p) => { const a = finder.alerts.get(p.user_id); return a && a.push && b.p_quality >= a.min_quality && canFinder(p.user_id); }).map(({ endpoint, p256dh, auth }) => ({ endpoint, p256dh, auth })));
    if (fn === "finder_push_gone") { const i = finder.push.findIndex((p) => p.endpoint === b.p_endpoint); if (i >= 0) finder.push.splice(i, 1); return send(200, null); }
    if (fn === "finder_log_run") { finder.runs.push({ ran_at: new Date().toISOString(), scanned: b.p_scanned, failed: b.p_failed, found: b.p_found, tracked: b.p_tracked, ms: b.p_ms, error: b.p_error }); return send(200, null); }
    return send(404, { code: "PGRST202" });
  }
  // ----- Corretoras: metadados por RLS (sem colunas cifradas); escrita/credenciais só via RPC com segredo -----
  const BK_COLS = ["vip_auto_split", "auto_capital", "scalp_auto", "scalp_auto_at", "scalp_risk", "vip_auto", "vip_auto_at", "vip_auto_seen_at", "id", "exchange", "label", "key_hint", "permissions", "can_trade", "ip_restricted", "bots_allowed", "env", "trading_enabled", "max_order_risk_usd", "max_orders_day", "max_leverage", "status", "last_error", "last_checked_at", "created_at"];
  if (u.pathname === "/rest/v1/broker_connections") {
    const sub = subOf(req); if (!sub) return send(401, { code: "42501" });
    const cols = (u.searchParams.get("select") || "*").split(","); if (cols.some((c) => c === "*" || !BK_COLS.includes(c.trim()))) return send(403, { code: "42501", message: "permission denied for column" });
    const idf = (u.searchParams.get("id") || "").replace(/^eq\./, ""); const mine = brokers.filter((b) => b.user_id === sub && (!idf || b.id === idf));
    const pick = (b) => Object.fromEntries(cols.map((c) => [c.trim(), b[c.trim()]]));
    if (req.method === "GET") return wantsObject ? (mine.length === 1 ? send(200, pick(mine[0])) : send(406, { code: "PGRST116", details: `The result contains ${mine.length} rows` })) : send(200, mine.map(pick));
    if (req.method === "DELETE") { for (const b of mine) brokers.splice(brokers.indexOf(b), 1); return send(200, mine.map(pick)); }
    if (req.method === "PATCH") { const body = await readBody(req); if (Object.keys(body).some((k) => !["label", "bots_allowed"].includes(k))) return send(403, { code: "42501" }); mine.forEach((b) => Object.assign(b, body)); return send(200, mine.map(pick)); }
    return send(403, { code: "42501" });
  }
  // ----- Envio de ordens (mesmas regras da migração 23, testada em Postgres real) -----
  // segurança (espelho das funções 29)
  if (u.pathname === "/rest/v1/action_log") { const sub = subOf(req); if (!sub) return send(401, {}); return send(200, (globalThis.__alog ?? []).filter((x) => x.user_id === sub).slice().reverse().slice(0, 100)); }
  const P29 = ["tfa_get", "tfa_setup", "tfa_mark", "tfa_status", "log_action", "admin_alert", "account_delete"];
  if (u.pathname.startsWith("/rest/v1/rpc/") && P29.includes(u.pathname.slice("/rest/v1/rpc/".length))) {
    const fn = u.pathname.slice("/rest/v1/rpc/".length); const b = await readBody(req); const sub = subOf(req); const T = (globalThis.__tfa ||= new Map()); const L = (globalThis.__alog ||= []);
    if (fn === "tfa_status") return send(200, !!T.get(sub)?.enabled);
    if (b.secret !== BILLING_SECRET) return send(403, { code: "42501", message: "billing_forbidden" });
    if (fn === "log_action") { L.push({ id: L.length + 1, user_id: b.p_user, at: new Date().toISOString(), kind: b.p_kind, ok: b.p_ok, account: b.p_account, symbol: b.p_symbol, detail: b.p_detail, device: b.p_device }); return send(200, null); }
    if (fn === "admin_alert") { for (const a of admins) addNotif(a, { kind: "admin_" + b.p_kind, category: "account", title: b.p_title, message: b.p_message, target: "/admin" }); return send(200, admins.size); }
    if (!sub) return send(401, { code: "28000" });
    if (fn === "account_delete") { if (admins.has(sub)) return send(200, "admin_account"); (globalThis.__deleted ||= []).push(sub); return send(200, "ok"); }
    if (fn === "tfa_get") { const r = T.get(sub); return send(200, r ? [{ secret_enc: r.secret_enc, enabled: r.enabled, last_step: r.last_step }] : []); }
    if (fn === "tfa_setup") { if (T.get(sub)?.enabled) return send(400, { code: "22023", message: "already_enabled" }); T.set(sub, { secret_enc: b.p_secret_enc, enabled: false, last_step: null }); return send(200, null); }
    if (fn === "tfa_mark") { if (b.p_enabled === false) { T.delete(sub); return send(200, null); } const r = T.get(sub); if (r) { r.last_step = Math.max(r.last_step ?? 0, b.p_step); if (b.p_enabled != null) r.enabled = b.p_enabled; } return send(200, null); }
  }
  // conta demo, alertas de preço, notificações e vigia (espelho das funções 27)
  if (u.pathname === "/rest/v1/price_alerts") {
    const sub = subOf(req); if (!sub) return send(401, { code: "42501" }); const A = (globalThis.__alerts ||= []);
    const idf = (u.searchParams.get("id") || "").replace(/^eq\./, ""); const mine = A.filter((a) => a.user_id === sub && (!idf || a.id === idf));
    if (req.method === "GET") return send(200, mine.slice().reverse().map(({ user_id: _u, last_price: _l, ...r }) => r));
    if (req.method === "DELETE") { for (const a of mine) A.splice(A.indexOf(a), 1); return send(204); }
    return send(403, { code: "42501" });
  }
  // app de PC (espelho da migração 63): documentos e alertas de estratégia, cada um só com os seus
  if (["/rest/v1/pc_docs", "/rest/v1/rpc/pc_docs_put", "/rest/v1/strategy_alerts", "/rest/v1/rpc/strategy_alert_create", "/rest/v1/rpc/strategy_alerts_load", "/rest/v1/rpc/strategy_alerts_save"].includes(u.pathname)) {
    const fn = u.pathname.split("/").pop(), sub = subOf(req), D = (globalThis.__docs ||= []), S = (globalThis.__salerts ||= []), b = req.method === "POST" ? await readBody(req) : {};
    if (fn === "strategy_alerts_load" || fn === "strategy_alerts_save") { if (b.secret !== BILLING_SECRET) return send(403, { code: "42501", message: "billing_forbidden" }); if (fn === "strategy_alerts_load") return send(200, S.filter((x) => x.active && b.p_ivs.includes(x.iv))); for (const o of b.ops) { const x = S.find((q) => q.id === o.id); if (x) { x.state = o.state; if (o.fired) { x.last_at = new Date().toISOString(); x.last_text = o.text; if (!x.repeat) x.active = false; } } } return send(200, null); }
    if (!sub) return send(401, { code: "28000" }); if (fn === "pc_docs") return send(200, D.filter((x) => x.user_id === sub).map(({ user_id: _u, ...r }) => r));
    if (fn === "pc_docs_put") { for (const x of b.p_docs) { const i = D.findIndex((q) => q.user_id === sub && q.kind === x.kind && q.id === x.id); if (i >= 0 && D[i].at >= x.at) continue; if (i >= 0) D.splice(i, 1); if (!x.del) D.push({ user_id: sub, id: x.id, kind: x.kind, data: x.data, at: x.at }); } return send(200, null); }
    if (fn === "strategy_alert_create") { const id = crypto.randomUUID(); S.push({ id, user_id: sub, name: b.p_name, strategy: b.p_strategy, symbols: b.p_symbols, iv: b.p_iv, repeat: b.p_repeat, active: true, expires_at: b.p_expires, created_at: new Date().toISOString(), last_at: null, last_text: null, state: {} }); return send(200, id); }
    const id = (u.searchParams.get("id") || "").replace(/^eq\./, ""), mine = S.filter((x) => x.user_id === sub && (!id || x.id === id)); if (req.method === "DELETE") { for (const x of mine) S.splice(S.indexOf(x), 1); return send(204); } return send(200, [...mine].reverse());
  }
  const P27 = ["demo_add", "demo_extra_reset", "demo_owner", "demo_enable", "demo_get", "demo_put", "demo_active", "alert_create", "alerts_active", "alerts_update", "notify_user", "push_list", "watch_load", "watch_save"];
  if (u.pathname.startsWith("/rest/v1/rpc/") && P27.includes(u.pathname.slice("/rest/v1/rpc/".length))) {
    const fn = u.pathname.slice("/rest/v1/rpc/".length); const b = await readBody(req); const sub = subOf(req);
    const D = (globalThis.__demo ||= new Map()); const A = (globalThis.__alerts ||= []); const W = (globalThis.__watch ||= new Map());
    if (fn === "alert_create") { if (!sub) return send(401, { code: "28000" }); if (A.filter((a) => a.user_id === sub && a.active).length >= 50) return send(400, { code: "22023", message: "too_many_alerts" });
      const id = crypto.randomUUID(); A.push({ id, user_id: sub, symbol: b.p_symbol, op: b.p_op, price: b.p_price, note: b.p_note, repeat: !!b.p_repeat, active: true, created_at: new Date().toISOString(), triggered_at: null, last_price: null }); return send(200, id); }
    if (b.secret !== BILLING_SECRET) return send(403, { code: "42501", message: "billing_forbidden" });
    if (fn === "demo_enable") { if (!sub) return send(401, { code: "28000" }); let c = brokers.find((x) => x.user_id === sub && x.exchange === "demo" && x.key_hint === "DEMO");
      if (!c) { c = { id: crypto.randomUUID(), user_id: sub, created_at: new Date().toISOString(), bots_allowed: false, exchange: "demo", env: "live", label: "Conta demo", key_hint: "DEMO", permissions: { read: true, futuresTrade: true, withdraw: false }, can_trade: true, ip_restricted: false, status: "active", last_error: null, last_checked_at: new Date().toISOString(), max_orders_day: 200, max_leverage: 50 }; brokers.push(c); }
      Object.assign(c, { key_enc: b.p_key_enc, secret_enc: b.p_secret_enc, trading_enabled: true, max_order_risk_usd: Math.min(100000, b.p_state.balance) });
      const prev = D.get(sub); D.set(sub, { state: b.p_state, version: (prev?.version ?? 0) + 1, active: false });
      for (const x of (globalThis.__tb?.bots?.values() ?? [])) if (x.connection_id === c.id && x.status !== "stopped") x.status = "stopped";
      return send(200, c.id); }
    if (fn === "demo_add") { if (!sub) return send(401, { code: "28000" }); const mine = brokers.filter((x) => x.user_id === sub && x.exchange === "demo"), max = admins.has(sub) ? 5 : { free: 1, pro: 3, max: 5 }[curPlan(sub)]; if (!mine.length) return send(400, { code: "22023", message: "main_first" }); if (mine.length >= max) return send(400, { code: "22023", message: "demo_limit" });
      let i = 2; while (mine.some((x) => x.key_hint === "DEMO" + i)) i++; brokers.push({ ...mine[0], id: b.p_id, created_at: new Date().toISOString(), label: b.p_label || "Conta demo " + i, key_hint: "DEMO" + i, key_enc: b.p_key_enc, secret_enc: b.p_secret_enc, max_order_risk_usd: Math.min(100000, b.p_state.balance) }); D.set(b.p_id, { state: b.p_state, version: 1, active: false, owner: sub }); return send(200, b.p_id); }
    if (fn === "demo_extra_reset") { const r = D.get(b.p_id); if (!r || r.owner !== sub) return send(200, false); r.state = b.p_state; r.version++; r.active = false; return send(200, true); }
    if (fn === "demo_owner") return send(200, D.get(b.p_key)?.owner ?? b.p_key);
    if (fn === "demo_get") { const r = D.get(b.p_user); return send(200, r ? [{ state: r.state, version: r.version }] : []); }
    if (fn === "demo_put") { const r = D.get(b.p_user); if (!r || r.version !== b.p_version) return send(200, false); r.state = b.p_state; r.version++; r.active = (b.p_state.positions?.length ?? 0) > 0 || (b.p_state.orders ?? []).some((o) => o.status === "new") || Object.values(b.p_state.cfd?.mk ?? {}).some((k) => k.positions?.length || k.orders?.length); return send(200, true); }
    if (fn === "demo_active") return send(200, [...D.entries()].filter(([, r]) => r.active).map(([k]) => k));
    if (fn === "alerts_active") return send(200, A.filter((a) => a.active).map(({ created_at: _c, triggered_at: _t, active: _a, ...r }) => r));
    if (fn === "alerts_update") { for (const x of b.ops ?? []) { const a = A.find((y) => y.id === x.id); if (!a) continue; a.last_price = x.last; if (x.fired) { a.triggered_at = new Date().toISOString(); if (!a.repeat) a.active = false; } } return send(200, null); }
    if (fn === "notify_user") { addNotif(b.p_user, { kind: b.p_kind, category: b.p_category, title: b.p_title, message: b.p_message, target: b.p_target }); (globalThis.__notes ||= []).push({ user: b.p_user, title: b.p_title, message: b.p_message }); return send(200, crypto.randomUUID()); }
    if (fn === "push_list") return send(200, finder.push.filter((x) => x.user_id === b.p_user).map(({ endpoint, p256dh, auth }) => ({ endpoint, p256dh, auth })));
    if (fn === "watch_load") return send(200, brokers.filter((c) => c.exchange !== "demo" && c.status === "active" && c.trading_enabled).map((c) => ({ id: c.id, user_id: c.user_id, exchange: c.exchange, env: c.env || "live", key_enc: c.key_enc, secret_enc: c.secret_enc, state: W.get(c.id) ?? {} })));
    if (fn === "watch_save") { W.set(b.p_id, b.p_state); return send(200, null); }
  }
  if (u.pathname === "/__notes") return send(200, globalThis.__notes ?? []);
  // robôs reais (espelho em memória das funções 26)
  if (u.pathname.startsWith("/rest/v1/rpc/tb_") || /^\/rest\/v1\/rpc\/ai_(call|calls_|perf)/.test(u.pathname)) {
    const fn = u.pathname.slice("/rest/v1/rpc/".length); const b = await readBody(req); const sub = subOf(req);
    if (fn.startsWith("ai_call") || fn === "ai_perf") {
      const A = (globalThis.__ai ||= []);
      if (fn !== "ai_perf" && b.secret !== BILLING_SECRET) return send(403, { code: "42501", message: "billing_forbidden" });
      if (fn === "ai_call_record") { let n = 0; for (const x of b.p_rows ?? []) { if (A.some((c) => c.symbol === x.symbol && c.side === x.side && c.mode === x.mode)) continue; A.unshift({ ...x, id: `ai${A.length + 1}`, status: "open", created_at: new Date().toISOString(), filled_at: null, exit: null, r: null }); n++; } return send(200, n); }
      if (fn === "ai_calls_open") return send(200, A.filter((c) => ["open", "filled"].includes(c.status)));
      if (fn === "ai_calls_update") { for (const o of b.ops ?? []) { const c = A.find((x) => x.id === o.id); if (c) Object.assign(c, o); } return send(200, null); }
      const by = {}; for (const c of A) { const m = (by[c.mode] ||= { closed: 0, wins: 0, losses: 0, avg_r: null, sum_r: 0 }); if (["target", "stop", "expired"].includes(c.status)) { m.closed++; m.sum_r += Number(c.r ?? 0); m.avg_r = m.sum_r / m.closed; } if (c.status === "target") m.wins++; if (c.status === "stop") m.losses++; }
      return send(200, { since: A.at(-1)?.created_at ?? null, total: A.length, by_mode: by, open: A.filter((c) => ["open", "filled"].includes(c.status)).length, not_filled: 0, recent: A.slice(0, 60).map(({ id, ...r }) => r) });
    }
    const T = (globalThis.__tb ||= { bots: new Map(), events: [] }); const ev = (id, kind, message) => T.events.unshift({ bot_id: id, at: new Date().toISOString(), kind, message });
    const err = (m, code = "22023") => send(400, { code, message: m });
    if (fn === "tb_public") return send(200, [...T.bots.values()].filter((x) => x.public && (!b.p_type || x.type === b.p_type) && x.status !== "error").map((x) => ({ id: x.id, type: x.type, symbol: x.symbol, symbols: x.symbols, params: x.params, leverage: x.leverage, title: x.title, owner: x.owner_name, status: x.status, copies: x.copies, started_at: x.started_at, stopped_at: x.stopped_at, roi: Math.round(((x.realized + x.unrealized) / x.investment) * 10000) / 100, pnl: x.realized + x.unrealized, min_investment: x.investment, maxdd: x.state?.maxdd ?? 0, pnl_source: x.state?.pnl_source ?? "estimado", curve: (x.state?.curve ?? []).map((c) => c.v) })));
    if (fn === "tb_load" || fn === "tb_save" || fn === "tb_create") { if (b.secret !== BILLING_SECRET) return send(403, { code: "42501", message: "billing_forbidden" }); }
    if (fn === "tb_load") return send(200, [...T.bots.values()].filter((x) => ["starting", "running", "stopping"].includes(x.status)).map((x) => { const c = brokers.find((r) => r.id === x.connection_id); return { bot: x, conn: c ? { exchange: c.exchange, env: c.env || "live", key_enc: c.key_enc, secret_enc: c.secret_enc, trading_enabled: !!c.trading_enabled, status: c.status, max_leverage: c.max_leverage } : null }; }));
    if (fn === "tb_save") { for (const x of b.ops ?? []) { const r = T.bots.get(x.id); if (!r) continue; r.status = r.status === "stopping" && ["running", "starting"].includes(x.status) ? r.status : x.status; if (x.state) r.state = x.state; r.realized += Number(x.realized_delta ?? 0); if (x.unrealized != null) r.unrealized = Number(x.unrealized); r.error = x.error ?? null; if (x.stop_reason) r.stop_reason = x.stop_reason; if (x.status === "stopped") r.stopped_at = new Date().toISOString(); r.last_tick_at = new Date().toISOString(); for (const e of x.events ?? []) ev(r.id, e.kind, e.message); } return send(200, null); }
    if (!sub) return send(401, { code: "28000" });
    if (fn === "tb_create") {
      const p = b.p; const c = brokers.find((r) => r.id === p.connection_id && r.user_id === sub); if (!c) return err("not_found", "P0002");
      if (c.status !== "active") return err("invalid_key"); if (!c.trading_enabled) return err("trading_disabled"); if (p.leverage > c.max_leverage) return err("leverage_too_high");
      if (p.public && !canFinder(sub)) return err("publish_plan", "42501");
      const mine = [...T.bots.values()].filter((x) => x.user_id === sub && ["starting", "running", "stopping"].includes(x.status)); if (mine.length >= 10) return err("too_many_bots");
      if ([...T.bots.values()].some((x) => x.connection_id === c.id && ["starting", "running", "stopping", "error"].includes(x.status) && x.symbols.some((s) => p.symbols.includes(s)))) return err("symbol_busy");
      const src = p.copied_from && T.bots.get(p.copied_from)?.public ? p.copied_from : null; const id = crypto.randomUUID();
      T.bots.set(id, { id, user_id: sub, connection_id: c.id, type: p.type, symbol: p.symbol, symbols: p.symbols, params: p.params, investment: Number(p.investment), leverage: p.leverage, status: "starting", state: {}, realized: 0, unrealized: 0, error: null, stop_reason: null, public: !!p.public, title: p.title ?? null, owner_name: profiles.get(sub)?.name?.split(" ")[0] || "Trader", copied_from: src, copies: 0, created_at: new Date().toISOString(), started_at: new Date().toISOString(), stopped_at: null });
      if (src) T.bots.get(src).copies++; ev(id, "created", src ? "Robô copiado de um robô público." : "Robô criado."); return send(200, id);
    }
    if (fn === "tb_stop") { let n = 0; for (const x of T.bots.values()) if (x.user_id === sub && ["starting", "running", "error"].includes(x.status) && (!b.p_id || x.id === b.p_id)) { x.status = "stopping"; x.stop_reason = "Parado pelo usuário."; n++; } return send(200, n); }
    if (fn === "tb_publish") { if (b.p_public && !canFinder(sub)) return err("publish_plan", "42501"); const x = T.bots.get(b.p_id); if (x && x.user_id === sub) { x.public = !!b.p_public; if (b.p_title) x.title = b.p_title; } return send(200, null); }
    if (fn === "tb_mine") return send(200, [...T.bots.values()].filter((x) => x.user_id === sub).reverse().map((x) => { const { state, user_id: _u, ...rest } = x; return { bot: { ...rest, summary: state?.summary ?? null }, events: T.events.filter((e) => e.bot_id === x.id).slice(0, 30) }; }));
    return send(404, { message: "unknown" });
  }
  // IA 24h (espelho em memória das funções 33)
  if (/^\/rest\/v1\/rpc\/ai24_/.test(u.pathname) || u.pathname === "/__ai24") {
    const A = (globalThis.__ai24 ||= { t: [], runs: [], state: {} }); if (u.pathname === "/__ai24") { if (u.searchParams.get("reset")) { A.t.length = 0; A.runs.length = 0; A.state = {}; } return send(200, A); }
    const b = await readBody(req); if (b.secret !== BILLING_SECRET) return send(403, { code: "42501" }); const ap = A.t.filter((x) => x.approved && x.pnl != null), sum = ap.reduce((q, x) => q + x.pnl, 0);
    if (u.pathname.endsWith("load")) return send(200, { open: A.t.filter((x) => x.status === "open"), uncommented: A.t.filter((x) => !x.comment).slice(0, 4), today_r: 0, pnl: sum, pnl_month: sum, state: A.state });
    if (u.pathname.endsWith("comment")) { const x = A.t.find((y) => y.id === b.p_id); if (x) { x.comment = b.p_text; x.comment_by = b.p_by; } return send(200, null); }
    const o = b.ops ?? {}, added = []; for (const x of o.update ?? []) { const t = A.t.find((y) => y.id === x.id && y.status === "open"); if (t) { Object.assign(t, x); if (x.r != null && t.approved) t.pnl = x.r * t.risk_usd; } }
    for (const x of o.open ?? []) if (!A.t.some((y) => y.symbol === x.symbol && y.tf === x.tf && y.status === "open")) { const t = { id: crypto.randomUUID(), status: "open", best_r: 0, worst_r: 0, comment: null, comment_by: null, exit: null, r: null, pnl: null, closed_at: null, last_price: x.entry, last_check: x.opened_at, ...x }; A.t.unshift(t); added.push(t); }
    for (const x of o.state ?? []) A.state[x.key] = x.value; if (o.run) A.runs.unshift({ id: A.runs.length + 1, ran_at: new Date().toISOString(), opened: added.length, error: null, ...o.run }); return send(200, added);
  }
  if (/^\/rest\/v1\/ai24_/.test(u.pathname)) {
    const A = (globalThis.__ai24 ||= { t: [], runs: [], state: {} }), sub = subOf(req); if (!sub) return send(401, { code: "42501" }); const mx = isMax(sub); if (!mx && !u.pathname.endsWith("trades")) return send(200, []);
    if (u.pathname.endsWith("runs")) return send(200, A.runs); if (u.pathname.endsWith("state")) return send(200, Object.entries(A.state).map(([key, value]) => ({ key, value })));
    const st = u.searchParams.get("status") || ""; return send(200, A.t.filter((x) => (mx || x.status !== "open") && (st.startsWith("eq.") ? x.status === st.slice(3) : st.startsWith("neq.") ? x.status !== st.slice(4) : true)));
  }
  if (u.pathname === "/rest/v1/rpc/vip_source_get") { const b = await readBody(req); return send(200, b.p_ref === "1" ? null : { open: true, side: "long", stop: 0.003292, target: null }); }
  if (u.pathname === "/rest/v1/rpc/vip_source_sync") return send(200, { moved: 0, closed: 0, lost: 0 });
  if (u.pathname === "/rest/v1/rpc/method_trades") { const sub = subOf(req), b = await readBody(req); if (!sub) return send(403, { code: "42501", message: "nao autorizado" }); if (!isMax(sub) && !admins.has(sub)) return send(200, []);
    return send(200, b.p_symbol === "BTCUSDT" ? [{ m: "claude", side: "short", entry: 47879.43, stop: 50030, target: null, trail: 50030, opened: Date.UTC(2026, 11, 28, 8, 2) }] : b.p_symbol === "ONDOUSDT" ? [{ m: "ia24", side: "short", entry: 0.1573, stop: 0.1715, target: 0.1148, trail: 0.155433, opened: Date.UTC(2026, 11, 25, 16, 2) }, { m: "vip", side: "short", entry: 0.16, stop: 0.172, target: 0.12, trail: null, opened: Date.UTC(2026, 11, 26, 16, 2) }] : []); }
  // bot simulado (espelho em memória das funções 24)
  if (u.pathname === "/rest/v1/rpc/owner_alerts") return send(200, []);
  if (u.pathname === "/rest/v1/rpc/ai24_signals") return send(200, []);
  // calls VIP automáticas e contas no admin (a lógica SQL real é testada no PGlite, em vipauto.test.ts)
  if (["/rest/v1/rpc/vip_auto_set", "/rest/v1/rpc/vip_auto_dismiss", "/rest/v1/rpc/vip_auto_load", "/rest/v1/rpc/admin_user_accounts"].includes(u.pathname)) {
    const b = await readBody(req), sub = subOf(req); if (u.pathname.endsWith("load")) return send(200, { open: [], live: [] }); if (!sub) return send(401, { code: "28000" });
    if (u.pathname.endsWith("accounts")) return admins.has(sub) ? send(200, brokers.filter((x) => b.p_users.includes(x.user_id)).map((x) => ({ user_id: x.user_id, id: x.id, exchange: x.exchange, env: x.env || "live", status: x.status, can_trade: x.can_trade, trading_enabled: !!x.trading_enabled, vip_auto: !!x.vip_auto, futures: !!x.permissions?.futuresTrade, max_risk: x.max_order_risk_usd, key_enc: x.key_enc, secret_enc: x.secret_enc }))) : send(403, { code: "42501", message: "admin_required" });
    if (u.pathname.endsWith("dismiss")) { for (const x of brokers) if (x.user_id === sub) x.vip_auto_seen_at = new Date().toISOString(); return send(200, null); }
    const row = brokers.find((x) => x.id === b.p_id && x.user_id === sub); if (!row) return send(400, { code: "P0002", message: "not_found" });
    Object.assign(row, { vip_auto: b.p_on, vip_auto_seen_at: new Date().toISOString(), ...(b.p_on ? { trading_enabled: true, max_order_risk_usd: b.p_max_risk ?? row.max_order_risk_usd } : {}) }); return send(200, null);
  }
  if (u.pathname === "/rest/v1/vip_auto_trades") return send(200, []);
  // Comunidade: as funções de verdade, num Postgres local (PGlite) com as migrações do projeto
  if (/^\/rest\/v1\/rpc\/community_/.test(u.pathname)) { const b = await readBody(req), sub = subOf(req), fn = u.pathname.split("/").pop(); if (!sub) return send(401, { code: "28000", message: "not_authenticated" }); const db = await (globalThis.__cm ||= cmDb()); return (globalThis.__cmq = (globalThis.__cmq ?? Promise.resolve()).then(async () => { try {
    await db.query("insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values ($1,$2,'h','{}') on conflict do nothing", [sub, `${sub}@t.com`]); if (admins.has(sub)) await db.query("insert into public.app_admins (user_id) values ($1) on conflict do nothing", [sub]); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [sub]);
    if (b.p_conn) { await db.exec("set session_replication_role = replica"); await db.query("insert into public.broker_connections (id, user_id, exchange, label, env, key_enc, secret_enc, key_hint) values ($1,$2,'bybit','','live','x','y','z') on conflict do nothing", [b.p_conn, sub]); await db.exec("set session_replication_role = origin"); }
    const k = Object.keys(b), r = await db.query(`select public.${fn}(${k.map((x, i) => `"${x}" => $${i + 1}`).join(", ")}) as r`, k.map((x) => (b[x] && typeof b[x] === "object" ? JSON.stringify(b[x]) : b[x]))); send(200, r.rows[0]?.r ?? null); } catch (e) { send(400, { code: e.code ?? "P0001", message: String(e.message) }); } })); }
  // painel Automático (a regra do banco é testada no PGlite, em automatico.test.ts)
  if (u.pathname === "/rest/v1/rpc/auto_load") return send(200, { open: [], live: [] });
  if (u.pathname === "/rest/v1/auto_choices") { const sub = subOf(req); return send(200, brokers.filter((x) => x.user_id === sub).flatMap((x) => (x.auto_on ?? []).map((strategy) => ({ connection_id: x.id, strategy })))); }
  if (u.pathname === "/rest/v1/rpc/auto_set") { const b = await readBody(req), sub = subOf(req), row = brokers.find((x) => x.id === b.p_id && x.user_id === sub); if (!row) return send(400, { code: "P0002", message: "not_found" }); if (b.p_strategies.length && !isMax(sub)) return send(400, { code: "22023", message: "plan_required" }); if (row.exchange !== "demo" && b.p_strategies.some((x) => x !== "vip")) return send(400, { code: "22023", message: "auto_real_locked" }); if (b.p_strategies.includes("vip")) for (const x of brokers) if (x.user_id === sub && x !== row) x.vip_auto = false; Object.assign(row, { vip_auto: b.p_strategies.includes("vip"), vip_auto_split: b.p_strategies.includes("vip"), auto_on: b.p_strategies.filter((x) => x !== "vip"), auto_capital: b.p_capital, trading_enabled: true }); return send(200, null); }
  // aba Scalp: robôs e trades inventados; a regra do banco (demo sim, real não) é testada no PGlite
  if (u.pathname === "/rest/v1/scalp_robots") return send(200, [{ robot: "nasdaq", since: new Date(Date.now() - 9e8).toISOString(), low: 101.4, fee: 98.7 }, { robot: "ouro", since: new Date(Date.now() - 9e8).toISOString(), low: 99.6, fee: 98.1 }]);
  if (u.pathname === "/rest/v1/scalp_signals") { const D = 864e5, mk = (i, robot, side, entry, exit, low, fee, st = "closed") => ({ id: `s${i}`, robot, symbol: robot === "ouro" ? "XAUUSDT" : "QQQUSDT", side, entry, stop: entry * 0.998, status: st, opened_at: new Date(Date.now() - i * D).toISOString(), closed_at: st === "closed" ? new Date(Date.now() - i * D + 2e7).toISOString() : null, exit_price: exit, reason: exit ? (low < 0 ? "stop" : "fechamento") : null, pnl_low: low, pnl_fee: fee }); return send(200, [mk(0, "nasdaq", "long", 679.2, null, null, null, "active"), mk(1, "ouro", "short", 3650.1, 3662.4, -1, -1.4), mk(2, "nasdaq", "long", 671.3, 676.9, 2.4, 1.1), mk(3, "ouro", "long", 3620.5, 3628.8, 0.6, -0.5), mk(4, "nasdaq", "short", 668.8, 669.9, -1, -1.4)]); }
  if (u.pathname === "/rest/v1/rpc/scalp_auto_load") return send(200, { open: [], live: [] });
  if (u.pathname === "/rest/v1/rpc/scalp_auto_set") { const b = await readBody(req), sub = subOf(req), row = brokers.find((x) => x.id === b.p_id && x.user_id === sub); if (!row) return send(400, { code: "P0002", message: "not_found" }); if (b.p_on && row.exchange !== "demo") return send(400, { code: "22023", message: "scalp_real_locked" }); Object.assign(row, { scalp_auto: b.p_on, scalp_risk: b.p_max_risk ?? row.scalp_risk ?? 10, trading_enabled: true }); return send(200, null); }
  if (u.pathname === "/rest/v1/rpc/admin_vip_auto") { const b = await readBody(req), sub = subOf(req); if (!admins.has(sub)) return send(403, { code: "42501", message: "admin_required" }); const row = brokers.find((x) => x.id === b.p_id); if (!row) return send(400, { code: "P0002", message: "not_found" }); if (!b.p_on) { row.vip_auto = false; return send(200, { result: "off", user_id: row.user_id }); } if (row.exchange === "demo") { row.vip_auto = true; row.trading_enabled = true; return send(200, { result: "on", user_id: row.user_id }); } row.vip_auto_seen_at = null; return send(200, { result: "invited", user_id: row.user_id }); }
  if (u.pathname === "/rest/v1/rpc/broker_trading_set") {
    const b = await readBody(req), sub = subOf(req); if (!sub) return send(401, { code: "28000" });
    const row = brokers.find((x) => x.id === b.p_id && x.user_id === sub); if (!row) return send(400, { code: "P0002", message: "not_found" });
    if (b.p_enabled && (row.status !== "active" || !row.can_trade || !row.permissions?.futuresTrade)) return send(400, { code: "22023", message: "trade_permission_required" });
    if ((b.p_max_risk !== null && b.p_max_risk !== undefined && (b.p_max_risk <= 0 || b.p_max_risk > 100000)) || (b.p_max_leverage != null && (b.p_max_leverage < 1 || b.p_max_leverage > 50))) return send(400, { code: "22023", message: "invalid" });
    Object.assign(row, { trading_enabled: b.p_enabled ?? row.trading_enabled, max_order_risk_usd: b.p_max_risk ?? row.max_order_risk_usd, max_orders_day: b.p_max_orders ?? row.max_orders_day, max_leverage: b.p_max_leverage ?? row.max_leverage });
    return send(200, null);
  }
  if (u.pathname === "/rest/v1/rpc/broker_order_begin" || u.pathname === "/rest/v1/rpc/broker_order_update") {
    const b = await readBody(req), sub = subOf(req); if (b.secret !== BILLING_SECRET) return send(403, { code: "42501", message: "billing_forbidden" }); if (!sub) return send(401, { code: "28000" });
    if (u.pathname.endsWith("update")) { const o = bkOrders.find((x) => x.id === b.p_id && x.user_id === sub); if (o) Object.assign(o, { status: b.p_status, exchange_order_id: b.p_exchange_order_id ?? o.exchange_order_id, avg_price: b.p_avg ?? o.avg_price, filled_qty: b.p_filled ?? o.filled_qty, protection: b.p_protection ?? o.protection, error: b.p_error, updated_at: new Date().toISOString() }); return send(200, null); }
    const ex = bkOrders.find((x) => x.client_order_id === b.p_client_id);
    if (ex) return ex.user_id !== sub ? send(409, { code: "23505", message: "conflict" }) : send(200, [{ id: ex.id, existing: true, status: ex.status, exchange_order_id: ex.exchange_order_id, error: ex.error }]);
    const c = brokers.find((x) => x.id === b.p_conn && x.user_id === sub); if (!c) return send(400, { code: "P0002", message: "not_found" });
    if (c.status !== "active" || !c.can_trade) return send(400, { code: "22023", message: "trade_permission_required" });
    if (!c.trading_enabled) return send(400, { code: "22023", message: "trading_disabled" });
    if (b.p_est_loss > c.max_order_risk_usd * 1.02) return send(400, { code: "22023", message: "risk_limit" });
    if (b.p_leverage > c.max_leverage) return send(400, { code: "22023", message: "leverage_limit" });
    if (bkOrders.filter((x) => x.connection_id === c.id && Date.now() - Date.parse(x.created_at) < 864e5).length >= c.max_orders_day) return send(400, { code: "22023", message: "daily_limit" });
    const o = { id: crypto.randomUUID(), user_id: sub, connection_id: c.id, exchange: c.exchange, env: c.env || "live", source: b.p_source, client_order_id: b.p_client_id, symbol: b.p_symbol, side: b.p_side, order_type: b.p_type, qty: b.p_qty, price: b.p_price, stop_loss: b.p_sl, take_profit: b.p_tp, leverage: b.p_leverage, est_loss_usd: b.p_est_loss, status: "pending", exchange_order_id: null, avg_price: null, filled_qty: null, protection: null, error: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    bkOrders.push(o); return send(200, [{ id: o.id, existing: false, status: o.status, exchange_order_id: null, error: null }]);
  }
  if (u.pathname === "/rest/v1/broker_orders") {
    const sub = subOf(req); if (!sub) return send(401, { code: "42501" }); if (req.method !== "GET") return send(403, { code: "42501" });
    const f = (k) => (u.searchParams.get(k) || "").replace(/^eq\./, ""); const cols = (u.searchParams.get("select") || "*").split(",");
    let mine = bkOrders.filter((x) => x.user_id === sub && (!f("id") || x.id === f("id")) && (!f("client_order_id") || x.client_order_id === f("client_order_id"))).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const pick = (o) => (cols[0] === "*" ? o : Object.fromEntries(cols.map((c) => [c, o[c]])));
    if (wantsObject) return mine.length === 1 ? send(200, pick(mine[0])) : mine.length === 0 ? send(406, { code: "PGRST116", details: "The result contains 0 rows" }) : send(406, { code: "PGRST116" });
    return send(200, mine.slice(0, +(u.searchParams.get("limit") || 100)).map(pick));
  }
  if (u.pathname === "/__orders") return send(200, bkOrders);
  if (["/rest/v1/rpc/broker_save", "/rest/v1/rpc/broker_credentials", "/rest/v1/rpc/broker_mark"].includes(u.pathname)) {
    const b = await readBody(req), sub = subOf(req); if (b.secret !== BILLING_SECRET) return send(403, { code: "42501", message: "billing_forbidden" }); if (!sub) return send(401, { code: "28000" });
    if (u.pathname.endsWith("broker_save")) {
      if (b.p_permissions?.withdraw) return send(400, { code: "22023", message: "withdraw_enabled" });
      if (brokers.filter((x) => x.user_id === sub).length >= 5) return send(400, { code: "22023", message: "too_many_connections" });
      let row = brokers.find((x) => x.user_id === sub && x.exchange === b.p_exchange && (x.env || "live") === (b.p_env || "live") && x.key_hint === b.p_key_hint);
      if (!row) { row = { id: crypto.randomUUID(), user_id: sub, created_at: new Date().toISOString(), bots_allowed: false, max_order_risk_usd: 20, max_orders_day: 20, max_leverage: 10 }; brokers.push(row); }
      Object.assign(row, { env: b.p_env || "live", trading_enabled: false, exchange: b.p_exchange, label: b.p_label || "", key_hint: b.p_key_hint, key_enc: b.p_key_enc, secret_enc: b.p_secret_enc, permissions: b.p_permissions, can_trade: !!b.p_can_trade, ip_restricted: !!b.p_ip_restricted, status: "active", last_error: null, last_checked_at: new Date().toISOString() });
      return send(200, row.id);
    }
    const row = brokers.find((x) => x.id === b.p_id && x.user_id === sub);
    if (u.pathname.endsWith("broker_credentials")) return send(200, row ? [{ exchange: row.exchange, env: row.env || "live", key_enc: row.key_enc, secret_enc: row.secret_enc, trading_enabled: !!row.trading_enabled, max_order_risk_usd: row.max_order_risk_usd, max_orders_day: row.max_orders_day, max_leverage: row.max_leverage, status: row.status, can_trade: row.can_trade }] : []);
    if (row) { const lostTrade = b.p_permissions && !b.p_permissions.futuresTrade; Object.assign(row, { status: b.p_status, permissions: b.p_permissions ?? row.permissions, last_error: b.p_error, last_checked_at: new Date().toISOString(), bots_allowed: b.p_status === "invalid" ? false : row.bots_allowed, trading_enabled: b.p_status === "invalid" || lostTrade ? false : row.trading_enabled }); }
    return send(200, null);
  }
  // ----- Etapa 3: Calls VIP (RLS e funções admin_* simuladas; a lógica SQL real é testada no PGlite) -----
  if (u.pathname === "/rest/v1/rpc/am_admin") { const sub = subOf(req); return send(200, !!sub && admins.has(sub)); }
  if (["/rest/v1/rpc/agencia_app", "/rest/v1/rpc/claude_mesa", "/rest/v1/rpc/bot_mesa"].includes(u.pathname)) {   // mesa simulada da Claude: valores inventados para teste
    const sub = subOf(req), pub = !u.pathname.endsWith("agencia_app"), bot = u.pathname.endsWith("bot_mesa"), hist = pub && !isMax(sub); if (!sub || (!pub && !admins.has(sub))) return send(403, { code: "42501", message: "nao autorizado" });
    const t = Date.now(), h = 36e5, pos = { moeda: "BTCUSDT", lado: 1, entrada: 100, agora: 104, stop: 96, stop0: 95, alvo: null, qtd: 1, risco: 5, setup: "Exemplo: fechou acima da zona com volume.", em: t - 5 * h, funding: 0 };
    const conta = (caixa) => ({ caixa, abertas: [], fechadas: [] });
    return send(200, { ...(hist ? { historico: true } : {}), scalpB: { desde: t - 48 * h, contas: { cfd: { inicio: 100, caixa: 100, topo: 100, parado: false }, bybit: { inicio: 100, caixa: 100, topo: 100, parado: false } }, aberta: null, fechadas: [] }, scalp: { desde: t - 48 * h, contas: { cfd: { inicio: 100, caixa: 100.8, topo: 101, parado: false }, bybit: { inicio: 100, caixa: 98.9, topo: 100, parado: false } }, aberta: null, fechadas: [{ lado: 1, entrada: 600, saida: 601, em: t - 20 * h, saiuEm: t - 19.5 * h, motivo: "tempo", bruto: 0.0017, pnl: { cfd: 0.8, bybit: -1.1 } }] }, atualizado: new Date(t - 12e4).toISOString(), parada: null, ligada: true, saude: { ok: true, falhas: [] }, sessoes: pub ? {} : { c2: "https://claude.ai/code/session_exemplo" },
      contas: { mesa: { caixa: 503, abertas: hist ? [] : [pos], fechadas: [{ ...pos, moeda: "ETHUSDT", lado: -1, saida: 97, saiuEm: t - 9 * h, pnl: 3, r: 0.6, motivo: "alvo" }] }, ...(pub && !bot ? {} : { bot: { caixa: 1012, mes: { id: "2026-12", inicio: 1000, parado: false }, abertas: hist ? [] : [{ ...pos, moeda: "SOLUSDT", setup: "Vela forte", nota: 4, melhor: 106, valor: 250, margem: 50, alav: 5, qtd: 2.5 }], fechadas: [{ ...pos, moeda: "AVAXUSDT", lado: -1, saida: 95, saiuEm: t - 30 * h, pnl: 12, r: 2.4, motivo: "stop movel" }] } }) },
      claude: hist ? { vigias: [], chamadas: [] } : { vigias: [{ id: "v1", moeda: "SOLUSDT", lado: 1, quando: { tipo: "fecha_acima", valor: 210.5, tf: 60 }, invalida: 198, criada: t - h, expira: t + 20 * h, nota: "Exemplo: só interessa se fechar acima da resistência.", etapa: 2, estado: "ativa" }],
        chamadas: [{ id: "c1", em: t - 7 * h, tipo: "fixa", situacao: "respondida", leitura: "Exemplo: mercado de lado, sem pressa.", notas: ["SOLUSDT: vigia criada"] }, { id: "c2", em: t - 5 * h, tipo: "vigia", moeda: "BTCUSDT", lado: 1, situacao: "respondida", leitura: "Exemplo: a zona segurou e o volume confirmou.", trade: "entrou", notas: [] }] },
      curva: Array.from({ length: 48 }, (_, i) => [Math.floor((t - (48 - i) * h) / 1e3), { mesa: 500 + Math.sin(i / 6) * 3 + i / 8 }]) });
  }
  if (u.pathname === "/rest/v1/rpc/my_plan") { const sub = subOf(req); return send(200, sub ? curPlan(sub) : "free"); }
  if (u.pathname === "/rest/v1/vip_calls" || u.pathname === "/rest/v1/vip_call_events") {
    const sub = subOf(req); if (!sub) return send(401, { code: "42501", message: "permission denied" }); if (req.method !== "GET") return send(403, { code: "42501", message: "permission denied" });
    const adm = admins.has(sub), paid = ["pro", "max"].includes(curPlan(sub));
    const visible = (c) => adm || (paid && c.status !== "draft" && (curPlan(sub) === "max" || c.status !== "active"));
    let rows = u.pathname.endsWith("vip_calls") ? vipCalls.filter(visible) : vipEvents.filter((e) => { const c = vipCalls.find((x) => x.id === e.call_id); return c && visible(c) && (adm || e.type !== "created"); });
    for (const [k, v] of u.searchParams.entries()) {
      if (["select", "order", "limit", "offset"].includes(k)) continue;
      if (v.startsWith("eq.")) rows = rows.filter((r) => String(r[k]) === v.slice(3));
      else if (v.startsWith("in.(")) { const set = v.slice(4, -1).split(",").map((x) => x.replace(/"/g, "")); rows = rows.filter((r) => set.includes(String(r[k]))); }
      else if (v.startsWith("ilike.")) { const needle = v.slice(6).replace(/[*%]/g, "").toLowerCase(); rows = rows.filter((r) => String(r[k]).toLowerCase().includes(needle)); }
      else if (v.startsWith("gte.")) rows = rows.filter((r) => r[k] && r[k] >= v.slice(4));
    }
    rows = [...rows].sort((a, b) => (u.pathname.endsWith("vip_calls") ? ((b.published_at ?? "9") > (a.published_at ?? "9") ? 1 : -1) || (b.seq - a.seq) : a.seq - b.seq));
    const lim = +(u.searchParams.get("limit") || 0); if (lim) rows = rows.slice(0, lim);
    const out = rows.map(({ seq, call_id, created_by, ...r }) => (u.pathname.endsWith("vip_call_events") ? { ...r } : r));
    if (wantsObject) return out.length === 1 ? send(200, out[0]) : send(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${out.length} rows` });
    return send(200, out);
  }
  // ----- Treino da IA (busca por palavras com radical simples; a busca em português real é testada no PGlite) -----
  const stem = (w) => w.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/(oes|aes|s)$/, "").slice(0, 6);
  const kbHits = (q, k) => { const terms = (q.match(/[\p{L}\d]{3,}/gu) || []).map(stem); if (!terms.length) return [];
    return train.docs.filter((d) => d.active).flatMap((d) => d.chunks.map((c) => ({ title: d.title, source: d.source, content: c, rank: terms.filter((t) => (c.match(/[\p{L}\d]{3,}/gu) || []).map(stem).includes(t)).length })))
      .filter((h) => h.rank > 0).sort((a, b) => b.rank - a.rank).slice(0, k); };
  if (u.pathname === "/rest/v1/rpc/ai_kb_all" || u.pathname === "/rest/v1/rpc/ai_training_config" || u.pathname === "/rest/v1/rpc/ai_kb_search") {
    const b = await readBody(req); if (b.secret !== BILLING_SECRET) return send(403, { code: "42501", message: "billing_forbidden" });
    if (!u.pathname.endsWith("ai_kb_search")) return send(200, { all: train.docs.filter((d) => d.active).map((d) => ({ title: d.title, content: d.chunks.map((c) => c.content ?? c).join("\n\n") })), instructions: train.instructions, examples: train.examples.filter((e) => e.active).slice(0, 8).map((e) => ({ q: e.question, a: e.answer })), docs: train.docs.filter((d) => d.active).length });
    return send(200, kbHits(b.q || "", b.k || 4));
  }
  if (u.pathname.startsWith("/rest/v1/rpc/admin_ai_")) {
    const sub = subOf(req), b = await readBody(req), fn = u.pathname.slice("/rest/v1/rpc/".length);
    if (!sub || !admins.has(sub)) return send(400, { code: "42501", message: "admin_required" });
    const log = (action, id) => audit.push({ id: crypto.randomUUID(), admin_id: sub, action, target_type: "ai", target_id: id, details: null, created_at: new Date().toISOString() });
    if (fn === "admin_ai_training") return send(200, { ...train, docs: train.docs.map(({ chunks, ...d }) => ({ ...d, chunks: chunks.length })) });
    if (fn === "admin_ai_set_instructions") { train.instructions = b.p_text || ""; train.instructions_updated_at = new Date().toISOString(); log("ai.instructions", "instructions"); return send(200, null); }
    if (fn === "admin_ai_add_doc") { if (!b.p_chunks?.length) return send(400, { code: "22023", message: "empty_document" }); const id = crypto.randomUUID();
      train.docs.unshift({ id, title: b.p_title, source: b.p_source, active: true, chars: b.p_chunks.join("").length, chunks: b.p_chunks, created_at: new Date().toISOString() }); log("ai.doc.add", id); return send(200, id); }
    if (fn === "admin_ai_doc_set") { const d = train.docs.find((x) => x.id === b.p_id); if (!d) return send(400, { code: "P0002", message: "not_found" }); if (b.p_delete) train.docs.splice(train.docs.indexOf(d), 1); else if (b.p_active != null) d.active = b.p_active; log("ai.doc", d.id); return send(200, null); }
    if (fn === "admin_ai_add_example") { const id = crypto.randomUUID(); train.examples.push({ id, question: b.p_q, answer: b.p_a, active: true, created_at: new Date().toISOString() }); log("ai.example.add", id); return send(200, id); }
    if (fn === "admin_ai_example_set") { const e = train.examples.find((x) => x.id === b.p_id); if (!e) return send(400, { code: "P0002", message: "not_found" }); if (b.p_delete) train.examples.splice(train.examples.indexOf(e), 1); else if (b.p_active != null) e.active = b.p_active; return send(200, null); }
    if (fn === "admin_ai_kb_preview") return send(200, kbHits(b.q || "", 4).map(({ title, content, rank }) => ({ title, content, rank })));
    return send(404, { code: "PGRST202" });
  }
  if (u.pathname.startsWith("/rest/v1/rpc/admin_")) {
    const sub = subOf(req), b = await readBody(req), fn = u.pathname.slice("/rest/v1/rpc/".length);
    if (!sub || !admins.has(sub)) return send(400, { code: "42501", message: "admin_required" });
    const err = (m, code = "22023") => send(400, { code, message: m }); const now = () => new Date(Date.now() + ++evSeq).toISOString();
    const ev = (call_id, type, extra = {}) => vipEvents.push({ id: ++evSeq, call_id, type, tp_index: null, price: null, note: null, created_at: now(), seq: evSeq, ...extra });
    const log = (action, id, details = null) => audit.push({ id: crypto.randomUUID(), admin_id: sub, action, target_type: id ? "vip_call" : "user", target_id: id, details, created_at: now() });
    const find = (id) => vipCalls.find((c) => c.id === id);
    const levelsOk = (c) => { const up = c.direction === "long"; const gt = (a, x) => (up ? a > x : a < x); const t = [c.tp1, c.tp2, c.tp3, c.tp4];
      if (!gt(c.entry, c.stop) || (c.tp1 == null ? !c.source : !gt(c.tp1, c.entry))) return false; for (let i = 1; i < 4; i++) { if (t[i] == null) continue; if (t[i - 1] == null || !gt(t[i], t[i - 1])) return false; } return c.leverage == null || ["crypto_futures", "forex"].includes(c.market); };
    const fromP = (p) => { const n = (v) => (v === "" || v == null ? null : Number(v)); return { market: p.market, symbol: String(p.symbol).toUpperCase(), direction: p.direction, entry: n(p.entry), stop: n(p.stop), tp1: n(p.tp1), tp2: n(p.tp2), tp3: n(p.tp3), tp4: n(p.tp4), leverage: n(p.leverage), notes: p.notes || null, analyst: p.analyst || null, source: p.source || null, source_ref: p.source_ref || null, trail: null }; };
    const publish = (c) => { if (c.status !== "draft") return "not_draft"; c.status = "active"; c.published_at = now(); ev(c.id, "published", { price: c.entry });
      for (const [uid] of subs) if (curPlan(uid) === "max") addNotif(uid, { kind: "vip_call", category: "market", title: `Nova call: ${c.direction.toUpperCase()} ${c.symbol}`, message: `Entrada ${c.entry} · Stop ${c.stop} · TP1 ${c.tp1}`, target: `/calls/${c.id}` });
      log("vip_call.publish", c.id); return null; };
    if (fn === "admin_create_call") { const c = { id: crypto.randomUUID(), ...fromP(b.p), status: "draft", targets_hit: 0, stop_hit: false, exit_price: null, close_reason: null, fees_pct: null, gross_result_pct: null, net_result_pct: null, created_at: now(), published_at: null, closed_at: null, updated_at: now(), seq: ++evSeq };
      if (!levelsOk(c)) return err("violates check constraint vip_calls_levels", "23514"); vipCalls.push(c); ev(c.id, "created"); log("vip_call.create", c.id, b.p); if (b.p_publish) publish(c); return send(200, c.id); }
    const c = find(b.p_id);
    if (fn === "admin_update_call") { if (!c) return err("not_found", "P0002"); if (!["draft", "active"].includes(c.status)) return err("call_finished"); const nc = { ...c, ...fromP(b.p) }; if (!levelsOk(nc)) return err("check constraint", "23514"); Object.assign(c, nc, { updated_at: now() }); if (c.status === "active") ev(c.id, "edited", { note: b.p.edit_note || null }); log("vip_call.update", c.id, b.p); return send(200, null); }
    if (fn === "admin_move_stop") { if (!c) return err("not_found", "P0002"); if (c.status !== "active") return err("not_active"); if (c.direction === "long" ? b.p_stop < c.stop : b.p_stop > c.stop) return err("stop_worse"); c.trail = b.p_stop; ev(c.id, "edited", { price: b.p_stop }); return send(200, null); }
    if (fn === "admin_repost_call") { if (!c) return err("not_found", "P0002"); if (c.status !== "active") return err("not_active"); const r = c.reposted ? { out: 0, real: 0, open: 1, why: [] } : { out: 1, real: 1, open: 0, why: ["A ordem não alcançou o mínimo da corretora."] }; if (!b.p_dry) c.reposted = true; return send(200, r); }
    if (fn === "admin_publish_call") { if (!c) return err("not_found", "P0002"); const e = publish(c); return e ? err(e) : send(200, null); }
    if (fn === "admin_hit_target") { if (!c) return err("not_found", "P0002"); if (c.status !== "active") return err("not_active"); const lvl = [c.tp1, c.tp2, c.tp3, c.tp4][b.p_tp - 1]; if (lvl == null) return err("invalid_target"); if (b.p_tp !== c.targets_hit + 1) return err("target_out_of_order");
      c.targets_hit = b.p_tp; ev(c.id, "tp_hit", { tp_index: b.p_tp, price: b.p_price ?? lvl }); log("vip_call.tp_hit", c.id); return send(200, null); }
    if (fn === "admin_close_call") { if (!c) return err("not_found", "P0002"); if (c.status !== "active") return err("not_active"); if (b.p_reason === "targets" && !c.targets_hit) return err("no_targets_hit");
      const ex = b.p_exit ?? (b.p_reason === "stop" ? c.stop : b.p_reason === "targets" ? [c.tp1, c.tp2, c.tp3, c.tp4][c.targets_hit - 1] : null); if (!ex) return err("exit_required");
      const d = c.direction === "long" ? 1 : -1, lev = c.leverage ?? 1, raw = (d * (ex - c.entry)) / c.entry * 100; const r4 = (x) => Math.round(x * 10000) / 10000;
      Object.assign(c, { status: "closed", exit_price: ex, close_reason: b.p_reason, fees_pct: b.p_fees ?? null, stop_hit: b.p_reason === "stop", gross_result_pct: r4(raw * lev), net_result_pct: b.p_fees == null ? null : r4((raw - b.p_fees) * lev), closed_at: now(), updated_at: now() });
      if (b.p_reason === "stop") ev(c.id, "stop_hit", { price: ex }); ev(c.id, "closed", { price: ex, note: b.p_note || null }); log("vip_call.close", c.id); return send(200, null); }
    if (fn === "admin_cancel_call") { if (!c) return err("not_found", "P0002"); if (!["draft", "active"].includes(c.status)) return err("call_finished"); c.status = "canceled"; ev(c.id, "canceled", { note: b.p_note || null }); log("vip_call.cancel", c.id); return send(200, null); }
    if (fn === "admin_add_call_note") { if (!c) return err("not_found", "P0002"); ev(c.id, "note", { note: b.p_note }); log("vip_call.note", c.id); return send(200, null); }
    if (fn === "admin_desk") return send(200, { auto: { real: 3, demo: 5 }, calls: Object.fromEntries(vipCalls.filter((x) => x.status === "active").map((x) => [x.id, { open: 4, closing: 0, closed: 0, fail: 1 }])), problems: [{ email: "ana@teste.com", symbol: "ETHUSDT", status: "error", reason: "Saldo insuficiente.", at: now() }] });
    if (fn === "analises_admin") return send(200, [{ id: 2, grupo: "Grupo A", em: now(), estado: "publicada", moeda: "AVAXUSDT", lado: "alta", nota: 8, motivo: null, mensagem: 1 }, { id: 1, grupo: "Grupo B", em: now(), estado: "recusada", moeda: "TRUTHUSDT", lado: "alta", nota: 3, motivo: "Tendência de queda forte.", mensagem: null }]);
    if (fn === "admin_broadcast") return send(200, subs.size);
    if (fn === "admin_overview") { const plans = {}; for (const [uid] of subs) plans[curPlan(uid)] = (plans[curPlan(uid)] || 0) + 1; const cs = {}; for (const x of vipCalls) cs[x.status] = (cs[x.status] || 0) + 1;
      return send(200, { users: subs.size, plans, subscriptions: {}, mrr_cents: [...subs.keys()].reduce((a, uid) => a + ({ pro: 3000, max: 5000 }[curPlan(uid)] || 0), 0), canceled_30d: 0, payments_30d: null, ai_30d: { requests: 0, errors: 0, blocked: 0, input_tokens: 0, output_tokens: 0, avg_latency_ms: null }, calls: cs, generated_at: now() }); }
    if (fn === "admin_list_users") { const all = [...new Set([...subs.keys(), ...admins])]; const emailOf = (id) => idEmail.get(id) ?? [...created.entries()].find(([, v]) => v.id === id)?.[0] ?? Object.entries(USERS).find(([, v]) => v.id === id)?.[0] ?? `${id.slice(0, 6)}@teste.com`;
      return send(200, all.map((id) => ({ id, email: emailOf(id), name: "Maria Teste", created_at: now(), plan: curPlan(id), sub_status: subs.get(id)?.status ?? null, period_end: subs.get(id)?.current_period_end ?? null, ai_used: aiUsage.get(id) || 0, is_admin: admins.has(id), sub_plan: subs.get(id)?.plan_id ?? null, grant_plan: liveGrant(id)?.plan_id ?? null, grant_expires: liveGrant(id)?.expires_at ?? null }))
        .filter((x) => !b.p_search || x.email.includes(b.p_search))); }
    if (fn === "admin_set_plan") { if (!["free", "pro", "max"].includes(b.p_plan)) return err("invalid_plan"); if (b.p_days != null && (b.p_days < 1 || b.p_days > 3650)) return err("invalid_days");
      const prev = grants.get(b.p_user)?.plan_id ?? null; if (b.p_plan === "free") grants.delete(b.p_user); else grants.set(b.p_user, { plan_id: b.p_plan, expires_at: b.p_days ? new Date(Date.now() + b.p_days * 864e5).toISOString() : null, note: b.p_note ?? null, granted_at: now() });
      if (!subs.has(b.p_user)) subs.set(b.p_user, subRow(b.p_user)); log(b.p_plan === "free" ? "plan.revoke" : "plan.grant", null, { plan: b.p_plan, previous: prev, days: b.p_days ?? null }); audit[audit.length - 1].target_id = b.p_user; return send(200, null); }
    if (fn === "admin_set_admin") { if (b.p_user === sub && !b.p_admin) return err("cannot_remove_self"); if (b.p_admin) admins.add(b.p_user); else admins.delete(b.p_user); log(b.p_admin ? "admin.grant" : "admin.revoke", null); return send(200, null); }
    if (fn === "admin_signal_to_call") { const sg = finder.signals.find((x) => x.id === b.p_signal); if (!sg) return err("not_found", "P0002"); if (sg.vip_call_id) return send(200, sg.vip_call_id);
      const c = { id: crypto.randomUUID(), market: "crypto_futures", symbol: sg.display, direction: sg.side, entry: sg.entry, stop: sg.stop, tp1: sg.targets[0], tp2: sg.targets[1] ?? null, tp3: sg.targets[2] ?? null, tp4: null, leverage: null,
        notes: `Gerada pelo Achador de calls (${sg.setup}, qualidade ${sg.quality}). ${sg.evidence.join(" · ")}`.slice(0, 2000), analyst: "Achador TRADEON (automático, revisado pelo admin)", status: "draft", targets_hit: 0, stop_hit: false, exit_price: null, close_reason: null, fees_pct: null, gross_result_pct: null, net_result_pct: null, created_at: now(), published_at: null, closed_at: null, updated_at: now(), seq: ++evSeq };
      vipCalls.push(c); ev(c.id, "created", { price: c.entry }); sg.vip_call_id = c.id; audit.push({ id: crypto.randomUUID(), admin_id: sub, action: "signal.to_call", target_type: "call_signal", target_id: sg.id, details: { call: c.id }, created_at: now() }); return send(200, c.id); }
    if (fn === "admin_audit") return send(200, [...audit].reverse().slice(0, b.p_limit || 50));
    return send(404, { code: "PGRST202" });
  }
  if (u.pathname.startsWith("/rest/v1/rpc/billing_")) {
    const b = await readBody(req), fn = u.pathname.slice("/rest/v1/rpc/".length);
    if (b.secret !== BILLING_SECRET) return send(403, { code: "42501", message: "billing_forbidden" });
    if (fn === "billing_claim_event") { if (webhookEvents.has(b.p_event_id)) return send(200, false); webhookEvents.add(b.p_event_id); return send(200, true); }
    if (fn === "billing_release_event") { webhookEvents.delete(b.p_event_id); return send(200, null); }
    if (fn === "billing_user_by_customer") { for (const [k, v] of subs) if (v.provider_customer_id === b.p_customer) return send(200, k); return send(200, null); }
    if (fn === "billing_link_customer") { subs.set(b.p_user, { ...subRow(b.p_user), provider: b.p_provider, provider_customer_id: b.p_customer }); return send(200, null); }
    if (fn === "billing_sync_subscription") {
      const old = subs.get(b.p_user);
      subs.set(b.p_user, { ...subRow(b.p_user), plan_id: b.p_plan, status: b.p_status, provider: b.p_provider, provider_customer_id: b.p_customer ?? old?.provider_customer_id ?? null, provider_subscription_id: b.p_subscription ?? old?.provider_subscription_id ?? null,
        started_at: old?.started_at ?? b.p_started, current_period_start: b.p_period_start, current_period_end: b.p_period_end, cancel_at_period_end: !!b.p_cancel_at_period_end, canceled_at: b.p_canceled_at, updated_at: new Date().toISOString() });
      if (!old || old.plan_id !== b.p_plan || old.status !== b.p_status) subEvents.push({ user_id: b.p_user, from_plan: old?.plan_id ?? null, to_plan: b.p_plan, from_status: old?.status ?? null, to_status: b.p_status, reason: String(b.p_reason || "sync").slice(0, 80), created_at: new Date().toISOString() });
      return send(200, null);
    }
    if (fn === "billing_record_payment") {
      const ex = payments.find((p) => p.provider_invoice_id === b.p_invoice), url = /^https:\/\//.test(b.p_url || "") ? b.p_url : null;
      if (ex) Object.assign(ex, { status: ["refunded", "partially_refunded"].includes(ex.status) ? ex.status : b.p_status, amount_cents: b.p_amount, invoice_url: url ?? ex.invoice_url, paid_at: b.p_paid_at ?? ex.paid_at, plan_id: b.p_plan ?? ex.plan_id });
      else payments.push({ id: crypto.randomUUID(), user_id: b.p_user, provider: b.p_provider, provider_invoice_id: b.p_invoice, plan_id: b.p_plan, amount_cents: b.p_amount, currency: String(b.p_currency).toLowerCase(), status: b.p_status, invoice_url: url, period_start: b.p_period_start, period_end: b.p_period_end, paid_at: b.p_paid_at, created_at: new Date().toISOString() });
      return send(200, null);
    }
    if (fn === "billing_mark_refund") { const ex = payments.find((p) => p.provider_invoice_id === b.p_invoice); if (ex) ex.status = b.p_full ? "refunded" : "partially_refunded"; return send(200, null); }
    return send(404, { code: "PGRST202" });
  }
  send(404, { error: "not found" });
}).listen(4020, "127.0.0.1", () => console.log("mock supabase on 4020"));
