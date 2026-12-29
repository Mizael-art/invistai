/** Comunidade: filtro do texto (sem rede). Barra o que golpista usa: link, telefone, convite para fora do app e pedido de senha ou chave. */
export type TextError = "empty" | "long" | "link" | "contact" | "secret";
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]{2,}\.(?:com|net|org|io|me|app|xyz|top|vip|site|online|link|info|club|shop|live|pro|gg|br|co|cc|biz|store)(?:\/\S*)?(?=$|[\s.,;!?)])/i, OURS = /\bhttps:\/\/(?:tradeon-coral\.vercel\.app|(?:www\.)?tradeonaiapp\.com\.br)(?=[/\s?#]|$)\S*/gi;
const PHONE = /(?<![\d.,])(?:\+?55[\s-]?)?\(?\d{2}\)?[\s-]?9?\d{4}[\s-]?\d{4}(?![\d.,]\d|\d)|\+\d[\d\s().-]{8,}\d/, APPS = /\b(?:t\.?me\/|wa\.?me\/|discord\.gg|chat\.whatsapp|whats?app|zap\s?zap|telegram)\b/i, CALL = /\b(?:me chama|chama no|chamar? (?:no|pelo)|manda|entra|entre|grupo|canal|contato|fale comigo|add)\b/i;
const SECRET = /\b(?:seed|frase de recupera|chave privada|private key|api[\s_-]?secret|sua senha|c[oó]digo (?:do|de) (?:sms|2fa|autenticador))/i, KEYLIKE = /\b(?=[A-Za-z0-9]*\d)(?=[A-Za-z0-9]*[a-z])(?=[A-Za-z0-9]*[A-Z])[A-Za-z0-9]{32,}\b/;
export function checkText(raw: string, max = 1000): { ok: true; text: string } | { ok: false; error: TextError } {
  const text = raw.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "").replace(/\n{3,}/g, "\n\n").trim(); if (!text) return { ok: false, error: "empty" }; if (text.length > max) return { ok: false, error: "long" };
  const t = text.replace(OURS, " "); if (SECRET.test(t) && /\b(?:manda|envia|passa|me d[aáeê]|informa|digita|preciso)\w*/i.test(t) || KEYLIKE.test(t)) return { ok: false, error: "secret" }; if (LINK.test(t)) return { ok: false, error: "link" };
  if (PHONE.test(t)) return { ok: false, error: "contact" }; if (APPS.test(t) && CALL.test(t)) return { ok: false, error: "contact" }; return { ok: true, text };
}
export const ROOM_ERR: Record<string, string> = { empty: "Escreva uma mensagem.", long: "A mensagem passou de 1.000 letras.", link: "Links não são permitidos, para proteger contra golpes.", contact: "Não coloque telefone nem convite para outro app. Isso protege contra golpes.", secret: "Nunca peça nem mostre senha, código ou chave.", slow_down: "Calma: espere um minuto para mandar mais.", repeated: "Você acabou de mandar essa mensagem.", banned: "Você está suspenso da comunidade.", bad_name: "Escolha outro nome, de 3 a 40 letras.", too_many: "Você já criou 5 grupos.", not_found: "Não encontrado. Talvez você não faça mais parte deste grupo.", read_only: "Só a equipe escreve neste canal.", removed: "Você foi removido deste grupo.", too_many_photos: "Você mandou muitas fotos nesta hora. Tente de novo mais tarde.", no_code: "Nenhuma conta com esse ID. Confira os 8 números.", own_code: "Esse é o seu próprio ID.", slow_code: "Muitas tentativas. Espere uma hora.", too_many_friends: "Você chegou ao limite de amigos ou de pedidos por hoje.", full: "Este grupo está cheio.", bad_photo: "Não foi possível usar essa imagem. Tente outra.", rate_limited: "Muitos pedidos. Aguarde um minuto.", unauthorized: "Sua sessão terminou. Entre de novo." };
export const roomErr = (e?: string) => ROOM_ERR[e ?? ""] ?? "Não foi possível agora. Tente de novo.";
/** Separa uma análise do canal em título, texto, toque do TRADEON, níveis e fonte, para virar um cartão. Mensagem comum volta só com o texto. */
export function postParts(body: string): { title: string | null; text: string; touch: string | null; levels: [string, string][]; foot: string | null } {
  const p = body.split(/\n{2,}/), foot = p.length > 1 && /^(?:Análise feita|Escrito) pela IA |^Fonte: /.test(p[p.length - 1]) ? p.pop()! : null, levels: [string, string][] = []; let touch: string | null = null;
  const rest = p.map((x) => { const q = foot ? x.match(/^Toque TRADEON: ([\s\S]+)$/) : null; if (q) { touch = q[1]; return ""; } return x.split("\n").filter((l) => { const m = l.match(/^(Preço agora|Confirma a ideia|Desfaz a ideia): (.{1,60})$/); if (m) levels.push([m[1], m[2]]); return !m; }).join("\n"); }).filter(Boolean);
  const title = foot && rest.length > 1 && rest[0].length <= 90 && !/[.!?]$/.test(rest[0]) ? rest.shift()! : null; return { title, text: rest.join("\n\n"), touch, levels, foot };
}
/** Aviso que chega ao celular e ao sino. */
export function notice(kind: "reply" | "mention" | "new", nick: string, room: string, body: string) { const b = body.replace(/\s+/g, " ").slice(0, 120); return { title: kind === "reply" ? `${nick} respondeu você em ${room}` : kind === "mention" ? `${nick} citou você em ${room}` : `Novas mensagens em ${room}`, message: `${nick}: ${b}` }; }

/** Patentes: contam os dias em que a pessoa abriu o app (somados, sem perder por faltar um dia). Não dependem de lucro, para não premiar risco. */
export const TIERS = [[1, "Novato"], [3, "Observador"], [7, "Analista"], [14, "Operador"], [21, "Estrategista"], [30, "Trader"], [60, "Gestor"], [120, "Mestre"], [365, "Lenda"]] as const;
export function tier(days: number) { let i = 0; TIERS.forEach(([d], k) => { if (days >= d) i = k; }); const nx = TIERS[i + 1]; return { level: i + 1, name: TIERS[i][1] as string, next: nx ? { name: nx[1] as string, left: nx[0] - days, pct: Math.round(((Math.max(days, 1) - TIERS[i][0]) / (nx[0] - TIERS[i][0])) * 100) } : null }; }
/** Resultado por dia (horário de Brasília) a partir do histórico da corretora: base = conta no começo do dia, andando para trás a partir do saldo de agora. */
export function dayResults(s: { equityUsd: number | null; unrealizedPnlUsd: number | null; closedPnl: { pnl: number; time: string }[] }, now = Date.now()): { day: string; pnl: number; base: number; n: number }[] {
  if (s.equityUsd === null || !(s.equityUsd > 0)) return []; const br = (t: number) => new Date(t - 3 * 36e5).toISOString().slice(0, 10), from = br(now - 7 * 864e5), m = new Map<string, { pnl: number; n: number }>();
  for (const x of s.closedPnl) { const t = Date.parse(x.time); if (!Number.isFinite(t) || !Number.isFinite(x.pnl)) continue; const d = br(t); if (d < from) continue; const c = m.get(d) ?? { pnl: 0, n: 0 }; c.pnl += x.pnl; c.n++; m.set(d, c); }
  let end = s.equityUsd - (s.unrealizedPnlUsd ?? 0); return [...m].sort((a, b) => b[0].localeCompare(a[0])).map(([day, c]) => { const base = Math.max(end - c.pnl, s.equityUsd! * 0.5); end -= c.pnl; return { day, pnl: c.pnl, base, n: c.n }; });
}
/** Os trades fechados da semana, para o banco calcular o % de cada um sobre a conta do dia. */
export function weekTrades(l: { pnl: number; time: string; symbol: string; side: "long" | "short" }[], now = Date.now()) { return l.flatMap((x) => { const t = Date.parse(x.time); return Number.isFinite(t) && Number.isFinite(x.pnl) && t > now - 7 * 864e5 ? [{ at: new Date(t).toISOString(), day: new Date(t - 3 * 36e5).toISOString().slice(0, 10), symbol: x.symbol, side: x.side, pnl: x.pnl }] : []; }).slice(0, 200); }
/** Foto: JPEG quadrado e pequeno. Devolve o arquivo sem os dados que o aparelho grava dentro dele (local, modelo do celular): o iPhone inclui esse bloco até em imagem redesenhada, por isso se tira em vez de recusar. */
export const cleanPhoto = (b: Uint8Array) => cleanJpeg(b, { bytes: 200_000, out: 90_000, min: 64, max: 512, square: true });
/** Foto de mensagem: qualquer formato, até 1.600 px de lado. */
export const cleanShot = (b: Uint8Array) => cleanJpeg(b, { bytes: 600_000, out: 590_000, min: 64, max: 1600, square: false });
function cleanJpeg(b: Uint8Array, o0: { bytes: number; out: number; min: number; max: number; square: boolean }): Uint8Array | null {
  if (b.length < 200 || b.length > o0.bytes || b[0] !== 0xff || b[1] !== 0xd8) return null; let end = b.length; while (end > 4 && !(b[end - 2] === 0xff && b[end - 1] === 0xd9)) end--; if (end <= 4) return null;
  const out: Uint8Array[] = [b.subarray(0, 2)]; let i = 2, size = false;
  while (i + 4 <= end) {
    if (b[i] !== 0xff) return null; const k = b[i + 1]; if (k === 0xff) { i++; continue; } const len = b[i + 2] * 256 + b[i + 3]; if (len < 2 || i + 2 + len > end) return null;
    if (k >= 0xc0 && k <= 0xc3) { const h = b[i + 5] * 256 + b[i + 6], w = b[i + 7] * 256 + b[i + 8]; if ((o0.square && w !== h) || Math.min(w, h) < o0.min || Math.max(w, h) > o0.max) return null; size = true; }
    if (k === 0xda) { if (!size) return null; out.push(b.subarray(i, end)); break; }
    if (!((k >= 0xe1 && k <= 0xef) || k === 0xfe)) out.push(b.subarray(i, i + 2 + len)); i += 2 + len;
  }
  const n = out.reduce((a, x) => a + x.length, 0), last = out[out.length - 1]; if (last[1] !== 0xda || n > o0.out) return null; const r = new Uint8Array(n); let o = 0; for (const x of out) { r.set(x, o); o += x.length; } return r;
}
