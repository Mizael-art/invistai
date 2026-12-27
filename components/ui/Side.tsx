/** Lado do trade ou do robô: seta para cima (Long), para baixo (Short) ou dupla (Neutro), sempre com o nome e a alavancagem. */
export function Side({ side, lev }: { side: "long" | "short" | "neutral"; lev?: number }) {
  return <em className={`bi-s ${side}`}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={side === "long" ? "M12 20V4M5 11l7-7 7 7" : side === "short" ? "M12 4v16M5 13l7 7 7-7" : "M4 12h16M8 7l-4 5 4 5M16 7l4 5-4 5"} /></svg>{side === "long" ? "Long" : side === "short" ? "Short" : "Neutro"}{lev && lev > 1 ? ` ${lev}x` : ""}</em>;
}
