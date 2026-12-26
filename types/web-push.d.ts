// Tipos mínimos do pacote web-push (v4 não publica tipos).
declare module "web-push" {
  export interface RequestDetails { method: string; headers: Record<string, string | number>; body: Buffer | null; endpoint: string }
  export function generateRequestDetails(subscription: { endpoint: string; keys: { p256dh: string; auth: string } }, payload?: string | Buffer | null,
    options?: { vapidDetails?: { subject: string; publicKey: string; privateKey: string }; TTL?: number; urgency?: "very-low" | "low" | "normal" | "high"; topic?: string }): RequestDetails;
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
}
