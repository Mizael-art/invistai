/** REGRA DA PLATAFORMA: toda abertura pelo TRADEON é em margem ISOLADA, nunca cruzada. Assim, sem stop, a perda para na margem da posição.
 *  Quem garante é o servidor (isolate() de cada corretora, antes de enviar). Aqui fica só a leitura do modo atual, para a tela avisar da mudança. */
export const isIsolated = (v: boolean | string[] | null | undefined, symbol: string) => (Array.isArray(v) ? v.includes(symbol) : v === true);
