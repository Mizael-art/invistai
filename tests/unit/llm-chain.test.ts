import { describe, it, expect } from "vitest";
import { llmChain, LlmError, modelId, modelLabel, publicModels, resetCooldown, withChain } from "@/lib/ai/llm";

describe("cadeia de modelos da IA", () => {
  const E = { AI_API_KEY: "k1", AI_BASE_URL: "https://api.groq.com/openai/v1", AI_MODEL: "openai/gpt-oss-120b", AI_ALT_MODELS: "openai/gpt-oss-20b, openai/gpt-oss-120b,",
    AI_FALLBACK_API_KEY: "k2", AI_FALLBACK_BASE_URL: "https://g/v1beta/openai", AI_FALLBACK_MODEL: "gemini-flash-latest", AI_FALLBACK_ALT_MODELS: "gemini-flash-lite-latest" } as unknown as NodeJS.ProcessEnv;
  it("principal → alternativos do mesmo provedor (mesma chave) → reserva → alternativos da reserva, sem repetir", () => {
    const c = llmChain(E);
    expect(c.map((x) => x.model)).toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-20b", "gemini-flash-latest", "gemini-flash-lite-latest"]);
    expect(c.map((x) => x.apiKey)).toEqual(["k1", "k1", "k2", "k2"]);
  });
  it("sem variáveis extras continua só principal + reserva", () => {
    expect(llmChain({ AI_API_KEY: "k1" } as unknown as NodeJS.ProcessEnv)).toHaveLength(1);
  });
  it("chaves grátis extras entram no fim; sem chave não aparecem; nada secreto no seletor", () => {
    const c = llmChain({ ...E, OPENROUTER_API_KEY: "k3", CEREBRAS_API_KEY: "k4" } as never); expect(c.at(-1)).toMatchObject({ model: "openrouter/free", apiKey: "k3", baseUrl: "https://openrouter.ai/api/v1" }); expect(c).toHaveLength(5);
    const pub = JSON.stringify(publicModels(c)); expect(pub).not.toMatch(/k1|k2|k3|https/); expect(pub).toContain("GPT-OSS 120B"); expect(pub).toContain("OpenAI · modelo aberto"); expect(modelLabel("gemini-flash-lite-latest")).toBe("Gemini Flash Lite");
  });
  it("troca sozinha quando acaba o limite, lembra disso e respeita a escolha", async () => {
    resetCooldown(); const chain = llmChain(E), seen: string[] = [], run = (bad: string[], code: string) => async (e: { model: string }) => { seen.push(e.model); if (bad.includes(e.model)) throw new LlmError(code); return e.model; }; const go = (r: never, pick?: string) => withChain({ chain, pick, deadline: Date.now() + 60_000, run: r });
    expect((await go(run(["openai/gpt-oss-120b"], "rate_limited") as never)).value).toBe("openai/gpt-oss-20b"); expect(seen).toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
    seen.length = 0; await go(run([], "") as never); expect(seen).toEqual(["openai/gpt-oss-20b"]);
    seen.length = 0; expect((await go(run([], "") as never, modelId(chain[3]))).value).toBe("gemini-flash-lite-latest");
    for (const code of ["http_402", "auth", "http_404"]) { resetCooldown(); expect((await go(run(["openai/gpt-oss-120b"], code) as never)).value).toBe("openai/gpt-oss-20b"); }
    resetCooldown(); await expect(go(run(chain.map((x) => x.model), "rate_limited") as never)).rejects.toThrow("rate_limited"); resetCooldown();
  });
});
