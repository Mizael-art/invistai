/** Mensagens de erro do envio (espelho, para o navegador, dos códigos do servidor). */
export const ERR: Record<string, string> = {
  trading_disabled: "O envio de ordens está desligado nesta conexão. Ative em Minha corretora → Envio de ordens.",
  trade_permission_required: "A chave não tem permissão de negociar futuros.", risk_limit: "A perda estimada no stop passa do seu limite por ordem.",
  isolated_blocked: "O TRADEON só opera em margem isolada, e sua conta está em cruzada com posição ou ordem aberta. Feche ou cancele o que está aberto, ou mude para isolada na corretora, e tente de novo.", 
  leverage_limit: "A alavancagem passa do seu limite (ou do máximo do contrato).", daily_limit: "Limite de ordens do dia atingido.", symbol_unavailable: "Contrato indisponível nesta corretora.",
  price_unavailable: "Sem preço da corretora agora. Tente de novo.", stop_crossed: "O preço já passou do stop.", stop_wrong_side: "O stop está do lado errado da entrada.",
  target_wrong_side: "O alvo está do lado errado da entrada.", below_min_qty: "Quantidade abaixo do mínimo do contrato.", below_min_notional: "Valor da ordem abaixo do mínimo da corretora.",
  price_far: "Preço limite muito distante do preço atual (máx. 15%).", invalid_price: "Preço inválido.", withdraw_enabled: "A chave tem permissão de saque — envio bloqueado.",
  invalid_key: "A corretora recusou a chave.", ip_not_allowed: "A corretora bloqueou o IP do servidor.", rate_limited: "Muitas requisições. Aguarde um instante.",
  cancel_rejected: "A corretora recusou o cancelamento.", plan_required: "Envio de ordens na conta real é dos planos Pro e Max.", invalid: "Dados inválidos.", not_found: "Conexão não encontrada.",
  no_position: "Não há posição aberta neste contrato.", unavailable: "A corretora não respondeu agora.", vault_unavailable: "Cofre de credenciais indisponível no servidor.",
};
export const errMsg = (c: string | undefined) => (c && ERR[c]) || "Não foi possível concluir agora.";
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
