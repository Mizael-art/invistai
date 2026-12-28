import { TOOL_DEFS, runTool, type Block, type ToolCtx } from "./tools";

/** Camada própria de orquestração: conversa com o modelo (OpenAI Chat Completions ou compatível, ou Anthropic Messages),
 *  executa as ferramentas pedidas no servidor e devolve o texto final + cartões. A chave fica só no servidor. */
export interface LlmEnv { provider: "openai" | "anthropic"; apiKey: string; model: string; baseUrl: string; reasoning?: string }
/** IA reserva (opcional), usada quando a principal atinge limite, cai ou falha: AI_FALLBACK_PROVIDER / _API_KEY / _MODEL / _BASE_URL. */
export function llmFallbackEnv(e = process.env): LlmEnv | null {
  if (!e.AI_FALLBACK_API_KEY) return null;
  return llmEnv({ AI_PROVIDER: e.AI_FALLBACK_PROVIDER, AI_API_KEY: e.AI_FALLBACK_API_KEY, AI_MODEL: e.AI_FALLBACK_MODEL, AI_BASE_URL: e.AI_FALLBACK_BASE_URL, AI_REASONING_EFFORT: e.AI_FALLBACK_REASONING_EFFORT } as unknown as NodeJS.ProcessEnv);
}
/** Erros em que vale tentar a IA reserva (limite, indisponibilidade, rede). Erros de conteúdo/configuração não. */
/** Cadeia de modelos tentados em ordem: principal, modelos alternativos do mesmo provedor (AI_ALT_MODELS — no Groq cada modelo
 *  tem o próprio limite por minuto), reserva (AI_FALLBACK_*) e alternativos da reserva (AI_FALLBACK_ALT_MODELS). */
export function llmChain(e = process.env): LlmEnv[] {
  const alts = (env: LlmEnv | null, list?: string) => (env ? [env, ...(list ?? "").split(",").map((m) => m.trim()).filter((m) => m && m !== env.model).map((model) => ({ ...env, model }))] : []);
  return [...alts(llmEnv(e), e.AI_ALT_MODELS), ...alts(llmFallbackEnv(e), e.AI_FALLBACK_ALT_MODELS), ...FREE_EXTRA.flatMap((x) => { const k = e[`${x.env}_API_KEY`]; const [model, ...rest] = (e[`${x.env}_MODELS`] || x.models).split(",").map((m) => m.trim()).filter(Boolean); return k && model ? alts({ provider: "openai", apiKey: k, model, baseUrl: x.url }, rest.join(",")) : []; })].slice(0, 8);
}
/** Provedores grátis extras, compatíveis com a API da OpenAI: basta a chave (ex.: OPENROUTER_API_KEY) para entrarem no fim da fila. <NOME>_MODELS troca os modelos. */
const FREE_EXTRA = [{ env: "OPENROUTER", url: "https://openrouter.ai/api/v1", models: "openrouter/free" }, { env: "CEREBRAS", url: "https://api.cerebras.ai/v1", models: "" }] as const;
/** Identificação pública de um modelo (sem chave nem endereço) para o seletor. */
export const modelId = (x: LlmEnv) => `${new URL(x.baseUrl).host.split(".").slice(-2, -1)[0]}:${x.model}`;
export function modelLabel(model: string): string {
  if (model === "openrouter/free") return "OpenRouter (grátis)";
  return model.replace(/^.*\//, "").replace(/:free$/, "").replace(/-latest$/, "").split("-").map((w) => (/^(gpt|oss|glm)$/i.test(w) ? w.toUpperCase() : /^\d+b$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(" ").replace(/^GPT OSS/, "GPT-OSS");
}
/** Quem faz o modelo, com o nome verdadeiro: a pessoa escolhe sabendo o que está usando. */
export const modelMaker = (m: string) => (/gpt-oss/i.test(m) ? "OpenAI · modelo aberto" : /gpt|^o\d/i.test(m) ? "OpenAI" : /gemini|gemma/i.test(m) ? "Google" : /claude/i.test(m) ? "Anthropic" : /qwen/i.test(m) ? "Alibaba" : /llama/i.test(m) ? "Meta" : "Modelo grátis");
export const publicModels = (chain = llmChain()) => chain.map((x) => ({ id: modelId(x), label: modelLabel(x.model), by: modelMaker(x.model) })).filter((m, i, a) => a.findIndex((y) => y.id === m.id) === i);

/** Falhas em que outra IA pode resolver: além de limite/queda, cota do dia ou crédito acabou (402/403), modelo retirado (404), pedido grande demais (413). */
export const tryNext = (code: string) => retriable(code) || ["auth", "empty", "invalid_response", "http_400", "http_402", "http_404", "http_413"].includes(code);
const cool = new Map<string, number>();
export const resetCooldown = () => cool.clear();
/** Tenta as IAs em ordem (a escolhida primeiro) até uma responder. A que acabou de bater no limite vai para o fim da fila por um tempo. */
export async function withChain<T>(o: { chain: LlmEnv[]; pick?: string | null; deadline: number; perModelMs?: number; run: (e: LlmEnv, budgetMs: number) => Promise<T>; onFail?: (e: LlmEnv, code: string) => Promise<void> | void }): Promise<{ value: T; env: LlmEnv }> {
  const now = Date.now(), hot = (x: LlmEnv) => ((cool.get(modelId(x)) ?? 0) > now ? 1 : 0), first = (x: LlmEnv) => (o.pick && modelId(x) === o.pick ? 0 : 1);
  const order = o.chain.map((x, i) => ({ x, i })).sort((a, b) => hot(a.x) - hot(b.x) || first(a.x) - first(b.x) || a.i - b.i).map((v) => v.x); let last: unknown = null;
  for (let i = 0; i < order.length; i++) {
    const left = o.deadline - Date.now(); if (left < 5_000) break; const e = order[i], per = o.perModelMs ?? (i === 0 ? 30_000 : 22_000);
    try { const value = await o.run(e, i === order.length - 1 ? left : Math.min(left, per)); cool.delete(modelId(e)); return { value, env: e }; }
    catch (x) { last = x; const code = x instanceof LlmError ? x.code : "unexpected"; await o.onFail?.(e, code); if (!tryNext(code)) throw x; if (code !== "empty" && code !== "http_413") cool.set(modelId(e), Date.now() + (code === "rate_limited" ? 90_000 : code === "timeout" || code === "network" || code.startsWith("http_5") ? 45_000 : 600_000)); }
  }
  throw last instanceof LlmError ? last : new LlmError("timeout");
}
export const retriable = (code: string) => code === "rate_limited" || code === "timeout" || code === "network" || /^http_5\d\d$/.test(code);
export function llmEnv(e = process.env): LlmEnv | null {
  const provider = e.AI_PROVIDER === "anthropic" ? "anthropic" : "openai"; const apiKey = e.AI_API_KEY || (provider === "openai" ? e.OPENAI_API_KEY : e.ANTHROPIC_API_KEY);
  if (!apiKey) return null;
  const reasoning = ["none", "minimal", "low", "medium", "high"].includes(e.AI_REASONING_EFFORT ?? "") ? e.AI_REASONING_EFFORT : undefined;
  return { provider, apiKey, reasoning, model: e.AI_MODEL || (provider === "openai" ? "gpt-4.1-mini" : "claude-haiku-4-5"),
    baseUrl: (e.AI_BASE_URL || (provider === "openai" ? "https://api.openai.com/v1" : "https://api.anthropic.com")).replace(/\/$/, "") };
}
export interface ChatTurn { role: "user" | "assistant"; content: string }
export interface RunResult { text: string; blocks: Block[]; tools: string[]; inputTokens: number; outputTokens: number }
export class LlmError extends Error { constructor(public code: string) { super(code); } }

const MAX_ROUNDS = 6, MAX_TOOL_CALLS = 10;
async function post(url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal, retried = false): Promise<Record<string, unknown>> {
  let res: Response;
  try { res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal, cache: "no-store" }); }
  catch (e) { throw new LlmError(signal.aborted ? "timeout" : "network"); }
  if (res.status === 401 || res.status === 403) throw new LlmError("auth");
  if (res.status === 429) {
    // Limite por minuto: se o provedor pede espera curta, espera uma vez e repete; senão, passa para o próximo modelo.
    const ra = Number(res.headers.get("retry-after")); const waitMs = Number.isFinite(ra) && ra > 0 ? ra * 1000 : NaN;
    if (!retried && waitMs <= 4000) { await new Promise((r) => setTimeout(r, waitMs)); if (!signal.aborted) return post(url, headers, body, signal, true); }
    throw new LlmError("rate_limited");
  }
  if (!res.ok) throw new LlmError(`http_${res.status}`);
  return res.json() as Promise<Record<string, unknown>>;
}

export async function runChat(env: LlmEnv, system: string, history: ChatTurn[], ctx: ToolCtx, timeoutMs = 55_000): Promise<RunResult> {
  const signal = AbortSignal.timeout(timeoutMs); const blocks: Block[] = []; const tools: string[] = []; let inTok = 0, outTok = 0, calls = 0;
  const exec = async (name: string, args: unknown) => { calls++; tools.push(name); if (calls > MAX_TOOL_CALLS) return { error: "tool_limit" }; const r = await runTool(name, args, ctx); blocks.push(...r.blocks); return r.result; };
  const parseArgs = (s: unknown) => { if (typeof s !== "string") return s ?? {}; try { return JSON.parse(s); } catch { return {}; } };

  if (env.provider === "openai") {
    const msgs: Record<string, unknown>[] = [{ role: "system", content: system }, ...history.map((h) => ({ role: h.role, content: h.content }))];
    const toolsDef = TOOL_DEFS.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } }));
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const j = await post(`${env.baseUrl}/chat/completions`, { authorization: `Bearer ${env.apiKey}` }, { model: env.model, messages: msgs, tools: toolsDef, tool_choice: round === MAX_ROUNDS - 1 ? "none" : "auto", temperature: 0.3, max_tokens: 1600, ...(env.reasoning ? { reasoning_effort: env.reasoning } : {}) }, signal);
      const u = j.usage as { prompt_tokens?: number; completion_tokens?: number } | undefined; inTok += u?.prompt_tokens ?? 0; outTok += u?.completion_tokens ?? 0;
      const m = (j.choices as { message?: { content?: string | null; tool_calls?: { id: string; function: { name: string; arguments: string } }[] } }[] | undefined)?.[0]?.message;
      if (!m) throw new LlmError("invalid_response");
      if (m.tool_calls?.length) {
        msgs.push({ role: "assistant", content: m.content ?? null, tool_calls: m.tool_calls });
        for (const tc of m.tool_calls) msgs.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(await exec(tc.function.name, parseArgs(tc.function.arguments))).slice(0, 12_000) });
        continue;
      }
      if (!m.content?.trim()) throw new LlmError("empty");
      return { text: m.content.trim(), blocks: dedupe(blocks), tools, inputTokens: inTok, outputTokens: outTok };
    }
    throw new LlmError("too_many_rounds");
  }
  // Anthropic Messages API
  const msgs: { role: string; content: unknown }[] = history.map((h) => ({ role: h.role, content: h.content }));
  const toolsDef = TOOL_DEFS.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters }));
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const j = await post(`${env.baseUrl}/v1/messages`, { "x-api-key": env.apiKey, "anthropic-version": "2023-06-01" },
      { model: env.model, system, messages: msgs, max_tokens: 1600, temperature: 0.3, ...(round === MAX_ROUNDS - 1 ? { tool_choice: { type: "none" } } : {}), tools: toolsDef }, signal);
    const u = j.usage as { input_tokens?: number; output_tokens?: number } | undefined; inTok += u?.input_tokens ?? 0; outTok += u?.output_tokens ?? 0;
    const content = (j.content as { type: string; text?: string; id?: string; name?: string; input?: unknown }[] | undefined) ?? [];
    const uses = content.filter((c) => c.type === "tool_use");
    if (uses.length) {
      msgs.push({ role: "assistant", content });
      const results = []; for (const tu of uses) results.push({ type: "tool_result", tool_use_id: tu.id, content: JSON.stringify(await exec(tu.name!, tu.input)).slice(0, 12_000) });
      msgs.push({ role: "user", content: results }); continue;
    }
    const text = content.filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
    if (!text) throw new LlmError("empty");
    return { text, blocks: dedupe(blocks), tools, inputTokens: inTok, outputTokens: outTok };
  }
  throw new LlmError("too_many_rounds");
}
/** Uma resposta só de texto, sem ferramentas (perguntas sobre dados já calculados pelo servidor). */
export async function runText(env: LlmEnv, system: string, history: ChatTurn[], timeoutMs = 22_000): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  const signal = AbortSignal.timeout(timeoutMs), msgs = history.map((h) => ({ role: h.role, content: h.content })); let text = "", inTok = 0, outTok = 0;
  if (env.provider === "openai") {
    const j = await post(`${env.baseUrl}/chat/completions`, { authorization: `Bearer ${env.apiKey}` }, { model: env.model, messages: [{ role: "system", content: system }, ...msgs], temperature: 0.3, max_tokens: 1200, ...(env.reasoning ? { reasoning_effort: env.reasoning } : {}) }, signal);
    const u = j.usage as { prompt_tokens?: number; completion_tokens?: number } | undefined; inTok = u?.prompt_tokens ?? 0; outTok = u?.completion_tokens ?? 0;
    text = (j.choices as { message?: { content?: string | null } }[] | undefined)?.[0]?.message?.content ?? "";
  } else {
    const j = await post(`${env.baseUrl}/v1/messages`, { "x-api-key": env.apiKey, "anthropic-version": "2023-06-01" }, { model: env.model, system, messages: msgs, max_tokens: 1200, temperature: 0.3 }, signal);
    const u = j.usage as { input_tokens?: number; output_tokens?: number } | undefined; inTok = u?.input_tokens ?? 0; outTok = u?.output_tokens ?? 0;
    text = ((j.content as { type: string; text?: string }[] | undefined) ?? []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
  }
  if (!text.trim()) throw new LlmError("empty");
  return { text: text.trim(), inputTokens: inTok, outputTokens: outTok };
}
/** Mantém o cartão mais recente de cada ativo/tipo e no máximo 6 cartões. */
function dedupe(b: Block[]): Block[] {
  const seen = new Set<string>(); const out: Block[] = [];
  for (let i = b.length - 1; i >= 0; i--) { const x = b[i]; const k = x.type === "asset" || x.type === "chart" ? `${x.type}:${x.symbol}` : x.type; if (seen.has(k)) continue; seen.add(k); out.unshift(x); }
  return out.slice(-6);
}
/** Uma pergunta com imagem, resposta em JSON (Gemini pela API compatível com a da OpenAI). */
export async function runVision(env: LlmEnv, system: string, text: string, jpegB64: string | null, timeoutMs = 25_000): Promise<Record<string, unknown>> {
  const j = await post(`${env.baseUrl}/chat/completions`, { authorization: `Bearer ${env.apiKey}` }, { model: env.model, messages: [{ role: "system", content: system }, { role: "user", content: [{ type: "text", text }, ...(jpegB64 ? [{ type: "image_url", image_url: { url: `data:image/jpeg;base64,${jpegB64}` } }] : [])] }], temperature: 0.2, max_tokens: 4000, response_format: { type: "json_object" }, ...(env.reasoning ? { reasoning_effort: env.reasoning } : {}) }, AbortSignal.timeout(timeoutMs));
  const t = (j.choices as { message?: { content?: string | null } }[] | undefined)?.[0]?.message?.content ?? ""; if (!t.trim()) throw new LlmError("empty");
  try { const o = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); if (o && typeof o === "object") return o; } catch { /* abaixo */ } throw new LlmError("invalid_response");
}
