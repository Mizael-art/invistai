import Anthropic from "@anthropic-ai/sdk";
import { LlmError, type ChatTurn, type RunResult } from "./llm";
import { TOOL_DEFS, runTool, type Block, type ToolCtx } from "./tools";

/** Claude (API da Anthropic), pago pelo dono do app: por isso fica fora da fila das outras IAs e gasta Claude Credits.
 *  A chave só existe no servidor (ANTHROPIC_API_KEY). Sem ela, o Claude aparece como "Em breve". */
export const CLAUDE_ID = "claude";
/** US$ por milhão de tokens: entrada, saída e leitura do cache. Gravar no cache custa 1,25x a entrada. */
const PRICE: Record<string, [number, number, number]> = { "claude-opus-5-6": [4, 20, 0.2], "claude-sonnet-5-6": [2, 10, 0.1], "claude-haiku-5-5": [0.1, 0.5, 0.01] };
const DEAR: [number, number, number] = [5, 25, 0.5];   // modelo fora da lista (ex.: reserva da Anthropic): conta pelo mais caro
const NAME: Record<string, string> = { "claude-opus-5-6": "Claude Opus 5.6", "claude-sonnet-5-6": "Claude Sonnet 5.6", "claude-haiku-5-5": "Claude Haiku 5.5" };
export const claudeModel = (e = process.env) => (e.CLAUDE_MODEL && NAME[e.CLAUDE_MODEL] ? e.CLAUDE_MODEL : "claude-opus-5-6");
export const claudeLabel = (e = process.env) => NAME[claudeModel(e)];
export const claudeReady = (e = process.env) => !!e.ANTHROPIC_API_KEY && !!e.BILLING_DB_SECRET;
/** Teto de gasto do app inteiro por mês, em US$. Ao chegar nele, o Claude para até o mês virar e as outras IAs continuam. */
export const claudeCap = (e = process.env) => { const n = Number(e.CLAUDE_MONTHLY_USD); return e.CLAUDE_MONTHLY_USD && Number.isFinite(n) && n >= 0 ? n : 20; };
type Usage = { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null };
export function claudeUsd(model: string, u: Usage) { const [i, o, r] = PRICE[model] ?? DEAR; return (u.input_tokens * i + (u.cache_creation_input_tokens ?? 0) * i * 1.25 + (u.cache_read_input_tokens ?? 0) * r + u.output_tokens * o) / 1e6; }

export interface ClaudeResult extends RunResult { usd: number; model: string }
/** Falha com o custo que já houve: os créditos voltam para a pessoa, mas o gasto entra na conta do mês. */
export class ClaudeError extends LlmError { constructor(code: string, public usd: number, public inTok: number, public outTok: number) { super(code); } }
const codeOf = (e: unknown) => (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError ? "auth" : e instanceof Anthropic.RateLimitError ? "rate_limited" : e instanceof Anthropic.APIConnectionTimeoutError || e instanceof Anthropic.APIUserAbortError ? "timeout" : e instanceof Anthropic.APIConnectionError ? "network" : e instanceof Anthropic.APIError ? `http_${e.status ?? 0}` : e instanceof LlmError ? e.code : "unexpected");
const ROUNDS = 5, MAX_CALLS = 8;

/** Conversa com o Claude. Com `ctx`, ele pode usar as ferramentas do app (preços, gráficos, base de conhecimento). */
export async function runClaude(o: { system: string; turns: ChatTurn[]; ctx?: ToolCtx; timeoutMs: number }): Promise<ClaudeResult> {
  const model = claudeModel(), end = Date.now() + o.timeoutMs, client = new Anthropic({ maxRetries: 1 }); let usd = 0, inTok = 0, outTok = 0, calls = 0, last = model; const blocks: Block[] = [], used: string[] = [];
  const messages: Anthropic.Beta.BetaMessageParam[] = o.turns.map((t) => ({ role: t.role, content: t.content }));
  const tools: Anthropic.Beta.BetaTool[] | undefined = o.ctx && TOOL_DEFS.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters as Anthropic.Beta.BetaTool.InputSchema }));
  try {
    for (let round = 0; round < ROUNDS; round++) {
      const left = end - Date.now(); if (left < 3_000) throw new LlmError("timeout");
      const m = await client.beta.messages.create({ model, max_tokens: 6000, output_config: { effort: "low" }, system: [{ type: "text", text: o.system, cache_control: { type: "ephemeral" } }], messages, ...(tools ? { tools, tool_choice: { type: round === ROUNDS - 1 ? "none" : "auto" } } : {}), betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }, { timeout: left, maxRetries: left > 25_000 ? 1 : 0 });
      last = m.model; usd += claudeUsd(m.model, m.usage); inTok += m.usage.input_tokens + (m.usage.cache_read_input_tokens ?? 0) + (m.usage.cache_creation_input_tokens ?? 0); outTok += m.usage.output_tokens;
      if (m.stop_reason === "refusal") throw new LlmError("refusal");
      if (m.stop_reason === "tool_use" && o.ctx) {
        const uses = m.content.filter((c): c is Anthropic.Beta.BetaToolUseBlock => c.type === "tool_use"); messages.push({ role: "assistant", content: m.content as Anthropic.Beta.BetaContentBlockParam[] });
        const results = await Promise.all(uses.map(async (t): Promise<Anthropic.Beta.BetaToolResultBlockParam> => { if (++calls > MAX_CALLS) return { type: "tool_result", tool_use_id: t.id, content: "Limite de consultas desta resposta. Responda com o que já tem.", is_error: true };
          used.push(t.name); try { const r = await runTool(t.name, t.input, o.ctx!); blocks.push(...r.blocks); return { type: "tool_result", tool_use_id: t.id, content: JSON.stringify(r.result).slice(0, 12_000) }; } catch { return { type: "tool_result", tool_use_id: t.id, content: "Dado indisponível agora.", is_error: true }; } }));
        messages.push({ role: "user", content: results }); continue;
      }
      const text = m.content.filter((c): c is Anthropic.Beta.BetaTextBlock => c.type === "text").map((c) => c.text).join("\n").trim(); if (!text) throw new LlmError("empty");
      return { text, blocks: lastOfEach(blocks), tools: used, inputTokens: inTok, outputTokens: outTok, usd, model: last };
    }
    throw new LlmError("too_many_rounds");
  } catch (e) { throw new ClaudeError(codeOf(e), usd, inTok, outTok); }
}
/** Um cartão por ativo e tipo (o mais recente), até 6. */
function lastOfEach(b: Block[]) { const m = new Map<string, Block>(); for (const x of b) { const k = "symbol" in x ? `${x.type}:${x.symbol}` : x.type; m.delete(k); m.set(k, x); } return [...m.values()].slice(-6); }
