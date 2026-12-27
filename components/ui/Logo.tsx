import { BARS, GAP, MARK_W, WORD, WORD_AI, WORD_W } from "./brand";

/** Marca TradeonAI: três barras subindo, a última termina numa estrela. Cores em --lb (verde), --lb2 (barra menor) e --lt (letras), definidas em `.lg`. */
export function LogoMark({ size = 26 }: { size?: number }) {
  return <svg className="lg-m" width={(size * MARK_W) / 200} height={size} viewBox={`0 0 ${MARK_W} 200`} aria-hidden="true">{BARS.map((d, i) => <path key={i} className={`b${i + 1}`} d={d} fillRule="evenodd" />)}</svg>;
}
/** Símbolo e nome na proporção da arte original. O tamanho vem da altura --lh; sem espaço, o CSS esconde só o nome. */
export function Logo({ mark = false }: { mark?: boolean }) {
  return (<span className="lg" role="img" aria-label="TradeonAI"><svg className="lg-m" viewBox={`0 0 ${MARK_W} 200`} aria-hidden="true">{BARS.map((d, i) => <path key={i} className={`b${i + 1}`} d={d} fillRule="evenodd" />)}</svg>
    {!mark && <span className="lg-w" style={{ marginLeft: `calc(var(--lh) * ${GAP / 200})` }}><svg viewBox={`0 0 ${WORD_W} 200`} aria-hidden="true"><path className="t" d={WORD} fillRule="evenodd" /><path className="ai" d={WORD_AI} fillRule="evenodd" /></svg></span>}</span>);
}
