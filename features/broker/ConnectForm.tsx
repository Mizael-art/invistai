"use client";
import { useState } from "react";

const ERR: Record<string, string> = {
  invalid_key: "Chave ou segredo inválidos (confira se copiou inteiros e se a chave não expirou).",
  withdraw_enabled: "Esta chave tem permissão de SAQUE. Por segurança a TRADEON não aceita: crie uma chave sem saque.",
  read_disabled: "A chave não tem permissão de leitura. Ative 'leitura' ao criar a chave.",
  permission_denied: "A corretora recusou a chave (permissão ou restrição de IP). Use uma chave somente leitura sem restrição de IP.",
  ip_not_allowed: "A chave tem restrição de IP e a TRADEON não tem IP fixo. Crie uma chave sem restrição de IP.",
  rate_limited: "Muitas tentativas. Aguarde alguns minutos.", too_many_connections: "Limite de 5 conexões atingido. Desconecte uma para adicionar outra.",
  plan_required: "Conexão com corretora é dos planos Pro e Max.", not_configured: "Conexão com corretoras ainda não configurada no servidor.", invalid: "Preencha a chave e o segredo corretamente.",
};
const HOWTO: Record<string, Record<"read" | "trade", string[]>> = {
  bybit: { read: ["Bybit → Perfil → API → Criar nova chave → 'Chaves geradas pelo sistema'.", "Uso: 'Conexão de API'. Permissões: marque SOMENTE LEITURA (Read-Only).", "Não marque Transferência nem Saque. Sem IP fixo, a Bybit expira a chave em 90 dias."],
    trade: ["Bybit → Perfil → API → Criar nova chave → 'Chaves geradas pelo sistema'.", "Permissões: 'Leitura e escrita' só em Contratos → Ordens e Posições (Unified Trading).", "NUNCA marque Transferência nem Saque (a TRADEON recusa). Sem IP fixo, a Bybit expira a chave em 90 dias.", "Para testar sem dinheiro real: crie a chave em testnet.bybit.com e escolha 'Testnet' abaixo."] },
  binance: { read: ["Binance → Perfil → Gerenciamento de API → Criar API → 'Gerada pelo sistema'.", "Deixe marcado só 'Ativar leitura'. NÃO marque saques, transferências, spot/margem nem futuros.", "Restrição de IP: deixe sem restrição (a TRADEON ainda não tem IP fixo)."],
    trade: ["Binance → Perfil → Gerenciamento de API → Criar API → 'Gerada pelo sistema'.", "Marque 'Ativar leitura' e 'Ativar futuros'. NUNCA marque saques nem transferências (a TRADEON recusa).", "Se a Binance só permitir futuros com restrição de IP, o envio pelo site não funciona (o site não tem IP fixo).", "Para testar sem dinheiro real: crie a chave em testnet.binancefuture.com e escolha 'Testnet' abaixo."] },
};
/** Formulário de conexão. A chave vai só para o servidor (HTTPS), que valida na corretora, cifra e descarta o texto puro. */
export function ConnectForm() {
  const [ex, setEx] = useState<"bybit" | "binance">("bybit"); const [mode, setMode] = useState<"read" | "trade">("read"); const [env, setEnv] = useState<"live" | "testnet">("live"); const [label, setLabel] = useState(""); const [k, setK] = useState(""); const [s, setS] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    const r = await fetch("/api/broker", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ exchange: ex, env, label: label || undefined, apiKey: k.trim(), apiSecret: s.trim() }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setErr(ERR[j.error] ?? "Não foi possível conectar agora."); return; }
    setK(""); setS(""); setLabel(""); window.location.assign(`/corretora?c=${j.id}`);
  }
  return (<form className="card" onSubmit={go} aria-label="Conectar corretora" data-testid="bk-form">
    <h2 className="cv-h">Conectar corretora</h2>
    <div className="seg2" role="radiogroup" aria-label="Corretora">{(["bybit", "binance"] as const).map((x) => <label key={x} className={ex === x ? "on long" : ""}><input type="radio" name="ex" value={x} checked={ex === x} onChange={() => setEx(x)} />{x === "bybit" ? "Bybit" : "Binance"}</label>)}</div>
    <div className="seg2" role="radiogroup" aria-label="Uso da chave">{(["read", "trade"] as const).map((x) => <label key={x} className={mode === x ? "on long" : ""}><input type="radio" name="mode" value={x} checked={mode === x} onChange={() => setMode(x)} />{x === "read" ? "Só acompanhar (leitura)" : "Acompanhar e enviar ordens"}</label>)}</div>
    <ol className="bk-howto">{HOWTO[ex][mode].map((t, i) => <li key={i}>{t}</li>)}</ol>
    <div className="seg2" role="radiogroup" aria-label="Ambiente">{(["live", "testnet"] as const).map((x) => <label key={x} className={env === x ? "on long" : ""}><input type="radio" name="env" value={x} checked={env === x} onChange={() => setEnv(x)} />{x === "live" ? "Conta real" : "Testnet (sem dinheiro real)"}</label>)}</div>
    <div className="af-row"><label className="af"><span>API Key</span><input value={k} onChange={(e) => setK(e.target.value)} autoComplete="off" spellCheck={false} data-testid="bk-key" required /></label>
      <label className="af"><span>API Secret</span><input type="password" value={s} onChange={(e) => setS(e.target.value)} autoComplete="new-password" spellCheck={false} data-testid="bk-secret" required /></label></div>
    <label className="af"><span>Apelido <small className="mt">(opcional)</small></span><input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder="Ex.: Conta principal" data-testid="bk-label" /></label>
    {err && <p className="note" role="alert" data-testid="bk-err">{err}</p>}
    <button className="btn" disabled={busy || !k || !s} data-testid="bk-connect">{busy ? "Validando na corretora…" : "Validar e conectar"}</button>
    <p className="src" style={{ marginTop: 10 }}>🔒 A chave é validada direto na corretora, guardada criptografada (AES-256) e nunca volta para o navegador. Chaves com permissão de saque são recusadas. O envio de ordens começa desligado; você liga depois, com a sua perda máxima. Ao conectar, a equipe do TRADEON passa a ver seu saldo e suas posições, para suporte.</p>
  </form>);
}
