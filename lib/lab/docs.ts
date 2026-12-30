/** Documentos do app de PC guardados na conta: estratégias, scripts, áreas de trabalho, diário e pesquisas. */
export const DOC_KINDS = { strategy: 400, script: 100, workspace: 60, journal: 3000, experiment: 300, monitor: 60, scan: 60, risk: 1 } as const;
export type DocKind = keyof typeof DOC_KINDS;
export interface Doc<T = unknown> { id: string; kind: DocKind; data: T; at: number; del?: boolean }
export const isDocKind = (x: unknown): x is DocKind => typeof x === "string" && Object.hasOwn(DOC_KINDS, x);
/** Fica com a versão mais nova de cada documento; apagado também conta como versão. */
export function mergeDocs(a: Doc[], b: Doc[]): Doc[] { const m = new Map<string, Doc>(); for (const x of [...a, ...b]) { const k = `${x.kind}:${x.id}`, y = m.get(k); if (!y || x.at > y.at) m.set(k, x); } return [...m.values()]; }
