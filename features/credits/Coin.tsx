/** Moeda dos créditos (faísca da IA) e da Reset Coin (seta de renovar). */
export function CreditCoin({ size = 18, reset = false }: { size?: number; reset?: boolean }) {
  return (<svg className={reset ? "cc rs" : "cc"} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" className="cc-b" /><circle cx="12" cy="12" r="8.4" className="cc-r" />
    {reset ? <path d="M15.8 10.2A4.3 4.3 0 1 0 16.2 13M16.3 7.6v2.9h-2.9" className="cc-l" /> : <path d="M12 6.6l1.35 4.05L17.4 12l-4.05 1.35L12 17.4l-1.35-4.05L6.6 12l4.05-1.35z" className="cc-s" />}</svg>);
}
