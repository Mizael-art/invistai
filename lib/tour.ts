/** Boas-vindas do primeiro acesso. Vale para contas criadas a partir daqui; quem já usava o app não vê. */
export const TOUR_SINCE = "2026-12-27T20:00:00Z";
/** Mostra só para conta nova que ainda não respondeu. A resposta fica na conta (user_metadata.tour), então vale em qualquer aparelho. */
export const needsTour = (createdAt: string | null | undefined, meta: Record<string, unknown> | null | undefined) => !!createdAt && Date.parse(createdAt) >= Date.parse(TOUR_SINCE) && !meta?.tour;
