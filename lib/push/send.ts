import { generateRequestDetails } from "web-push";

/** Envio de Web Push (notificação no celular/navegador) com VAPID. A criptografia do conteúdo é do pacote web-push;
 *  o envio é feito com fetch (testável e com tempo limite). Chaves: NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT. */
export interface PushSub { endpoint: string; p256dh: string; auth: string }
export interface PushPayload { title: string; body: string; url: string; tag?: string }
export function vapidEnv(e = process.env) {
  const publicKey = e.NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey = e.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  return { subject: e.VAPID_SUBJECT || "mailto:suporte@tradeon.app", publicKey, privateKey };
}
/** Resultado: "ok", "gone" (inscrição expirada/removida — apagar) ou "error". Nunca lança. */
export async function sendPush(sub: PushSub, payload: PushPayload, v = vapidEnv()): Promise<"ok" | "gone" | "error"> {
  if (!v) return "error";
  try {
    const d = generateRequestDetails({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload),
      { vapidDetails: v, TTL: 3600, urgency: "high", topic: payload.tag?.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined });
    const res = await fetch(d.endpoint, { method: d.method, headers: d.headers as Record<string, string>, body: d.body as unknown as BodyInit, signal: AbortSignal.timeout(8000) });
    if (res.status === 404 || res.status === 410) return "gone";
    return res.ok ? "ok" : "error";
  } catch { return "error"; }
}
