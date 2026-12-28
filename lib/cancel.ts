/** Pesquisa de quem cancela. Tudo é opcional: o cancelamento nunca depende das respostas. */
export const REASONS = [["preco", "Está caro para mim"], ["uso", "Usei pouco"], ["falta", "Faltou algo que eu precisava"], ["dificil", "Achei difícil de usar"], ["erro", "Encontrei erros"], ["pausa", "Vou parar de operar por um tempo"], ["outro_app", "Vou usar outro app"], ["outro", "Outro motivo"]] as const;
export type Reason = (typeof REASONS)[number][0];
export const REASON_IDS = REASONS.map((r) => r[0]) as [Reason, ...Reason[]];
export const reasonLabel = (id: string | null) => REASONS.find((r) => r[0] === id)?.[1] ?? "Sem motivo";
/** Ainda dentro dos 7 dias para desistir com o dinheiro de volta? */
export const inRefund = (startedAt: string | null, now = Date.now()) => !!startedAt && now - Date.parse(startedAt) < 7 * 864e5;
