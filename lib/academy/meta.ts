/** Rótulos da Academy (conquistas, categorias, níveis). */
export const LEVEL: Record<string, string> = { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" };
export const LAB_CAT: Record<string, string> = { candles: "Candles", tendencia: "Tendência", sr: "Suporte e resistência", estrutura: "Estrutura de mercado", indicadores: "Indicadores", smc: "Smart Money Concepts", estrategia: "Estratégias", risco: "Gestão de risco", gestao: "Gestão de operações", mindset: "Mindset" };
export const LAB_KIND: Record<string, string> = { analysis: "Análise gráfica", prediction: "Previsão de movimento", identify: "Identificação", trade: "Simulação de operação", manage: "Operação em andamento", scenario: "Cenário" };
export const ACH: Record<string, { t: string; d: string }> = {
  first_lesson: { t: "Primeiro candle", d: "Concluiu a primeira aula." }, lessons_10: { t: "Ritmo", d: "10 aulas concluídas." }, lessons_50: { t: "Dedicação", d: "50 aulas concluídas." }, lessons_100: { t: "Maratona", d: "100 aulas concluídas." },
  streak_7: { t: "Constância", d: "7 dias de sequência de estudos." }, streak_30: { t: "Hábito", d: "30 dias de sequência de estudos." },
  lab_first: { t: "Mão na massa", d: "Primeiro desafio do Trading Lab." }, lab_10: { t: "Laboratório", d: "10 desafios diferentes no Trading Lab." }, lab_25: { t: "Analista", d: "25 desafios diferentes no Trading Lab." },
  perfect_score: { t: "Gabarito", d: "100% em uma avaliação." }, final_exam: { t: "Avaliação geral", d: "Aprovado na avaliação geral." }, certified: { t: "Formado", d: "Certificado de conclusão emitido." },
};
export function achLabel(key: string, modules: { slug: string; code: string; title: string }[] = []) {
  if (key.startsWith("module:")) { const m = modules.find((x) => x.slug === key.slice(7)); return { t: m ? `${m.code} concluído` : "Módulo concluído", d: m ? m.title : "Aprovado na avaliação do módulo." }; }
  return ACH[key] ?? { t: key, d: "" };
}
export const minutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim() : `${m} min`);
