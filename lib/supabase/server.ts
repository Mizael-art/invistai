import { cookies, headers } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./env";

export const supabaseConfigured = () => getSupabaseEnv() !== null;

const BEARER = /^Bearer ([A-Za-z0-9_-]{10,2000}\.[A-Za-z0-9_-]{10,4000}\.[A-Za-z0-9_-]{0,1000})$/;

/** App de desktop (TRADEON Terminal): sem cookies, manda o JWT do usuário em `Authorization: Bearer`.
 *  O cliente usa o MESMO token em todas as consultas → RLS idêntica à do site. Navegadores não conseguem
 *  enviar esse cabeçalho para cá sem CORS (não habilitado), então não abre brecha de CSRF. */
function bearerClient(env: { url: string; anonKey: string }, token: string) {
  const c = createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const getUser = c.auth.getUser.bind(c.auth);
  (c.auth as unknown as { getUser: (jwt?: string) => ReturnType<typeof getUser> }).getUser = (jwt?: string) => getUser(jwt ?? token);
  return c as unknown as CookieClient;
}
type CookieClient = ReturnType<typeof cookieClient>;

/** Cliente com a sessão do usuário (anon key + RLS). Retorna null se o Supabase não estiver configurado. */
export async function getSupabase() {
  const env = getSupabaseEnv();
  if (!env) return null;
  try {
    const m = (await headers()).get("authorization")?.match(BEARER);
    if (m) return bearerClient(env, m[1]);
  } catch { /* fora de uma requisição (ex.: build) */ }
  return cookieClient(env, await cookies());
}

function cookieClient(env: { url: string; anonKey: string }, store: Awaited<ReturnType<typeof cookies>>) {
  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => { try { list.forEach(({ name, value, options }) => store.set(name, value, { ...options, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" })); } catch { /* Server Component: cookies só podem ser gravados em route handlers/middleware */ } },
    },
  });
}
