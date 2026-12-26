import shots from "@/lib/guide/shots.json";

/** Print do app com marcadores numerados (posições medidas na hora do print) e a legenda embaixo. */
type S = { w: number; h: number; pins: { n: number; x: number; y: number; label: string }[] };
export function Shot({ id, alt }: { id: string; alt: string }) {
  const s = (shots as Record<string, S>)[id]; if (!s) return null;
  return (<figure className="gs" data-testid="guide-shot">
    <div className="gs-frame"><img src={`/aprender/${id}.webp`} alt={alt} width={s.w} height={s.h} loading="lazy" />
      {s.pins.map((p) => <span key={p.n} className="gs-pin" style={{ left: `${p.x}%`, top: `${p.y}%` }} aria-hidden>{p.n}</span>)}</div>
    {s.pins.length > 0 && <figcaption><ol className="gs-legend">{s.pins.map((p) => <li key={p.n}><b>{p.n}</b>{p.label}</li>)}</ol></figcaption>}
  </figure>);
}
