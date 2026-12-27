import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

export type MethodOn = { demo: boolean; real: boolean } | null;
export type MethodId = "bot" | "ia24" | "claude";
const INFO: Record<MethodId, { name: string; icon: string; how: string }> = {
  bot: { name: "Bot TRADEON", icon: "bot", how: "Segue a tendência no gráfico de 4 horas. Entra só nos melhores sinais, então pode passar dias sem operar." },
  ia24: { name: "IA 24h", icon: "radar", how: "Lê as criptos mais negociadas a cada 5 minutos, dia e noite. Só entra quando o gráfico de 4 horas confirma." },
  claude: { name: "Claude", icon: "sparkle", how: "Analisa o mercado em horários marcados e quando algo importante acontece. Só entra depois de confirmar duas vezes." },
};
/** Desenho de fundo de cada método: velas subindo, radar e faísca. */
function Art({ id }: { id: MethodId }) {
  if (id === "bot") return <svg className="mt-art" viewBox="0 0 160 120" aria-hidden="true">{[[14, 78, 26], [42, 62, 30], [70, 66, 20], [98, 40, 34], [126, 18, 38]].map(([x, y, h], i) => <g key={x} className={i === 2 ? "o" : ""}><path d={`M${x + 8} ${y - 9}v${h + 18}`} /><rect x={x} y={y} width="16" height={h} rx="4" /></g>)}</svg>;
  if (id === "ia24") return <svg className="mt-art" viewBox="0 0 160 120" aria-hidden="true">{[18, 38, 58, 78].map((r) => <circle key={r} cx="112" cy="54" r={r} />)}<path d="M112 54L176 8A78 78 0 0 1 190 54z" className="f" /><circle cx="76" cy="38" r="5" className="d" /><circle cx="128" cy="84" r="4" className="d" /></svg>;
  return <svg className="mt-art" viewBox="0 0 160 120" aria-hidden="true"><g transform="translate(106 54)">{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M0 -20V${i % 2 ? -50 : -68}`} transform={`rotate(${i * 30})`} />)}</g></svg>;
}
/** Linha do saldo: só aparece quando houve movimento de verdade. */
function Line({ v }: { v: number[] }) {
  const step = Math.max(1, Math.floor(v.length / 120)), a = v.filter((_, i) => i % step === 0 || i === v.length - 1), lo = Math.min(...a), hi = Math.max(...a); if (a.length < 3 || hi - lo < Math.abs(hi) * 0.0005) return null;
  const d = a.map((y, i) => `${i ? "L" : "M"}${((i / (a.length - 1)) * 320).toFixed(1)} ${(54 - ((y - lo) / (hi - lo)) * 46).toFixed(1)}`).join("");
  return <svg className="mt-line" viewBox="0 0 320 60" preserveAspectRatio="none" aria-hidden="true"><path d={`${d}V60H0Z`} className="a" /><path d={d} className="l" vectorEffect="non-scaling-stroke" /></svg>;
}
const nf = (n: number) => Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Cartão de cada método: se está funcionando, quanto tem, como foi e o que ele faz, em uma olhada. */
export function MethodCard({ id, ok, checked, equity, start, curve, stats, copy, on = null }: { id: MethodId; ok: boolean; checked: string; equity: number; start: number; curve?: number[]; stats: { k: string; v: string; s?: string; tone?: "up" | "dn" | "" }[]; copy: boolean; /** onde já está ligado */ on?: MethodOn }) {
  const m = INFO[id], diff = equity - start, pct = start ? (diff / start) * 100 : 0, [int, dec] = nf(equity).split(","), flat = Math.abs(pct) < 0.005;
  return (<section className={`mt-c ${id}`} data-testid={`method-${id}`}><Art id={id} />
    <header><i><Icon name={m.icon} size={26} /></i><div><h1>{m.name}</h1><p className={ok ? "mt-s" : "mt-s off"} data-testid={`${id}-health`}><u />{checked}</p></div></header>
    <div className="mt-b"><span>Saldo simulado</span><b className="num">US$ {int}<small>,{dec}</small></b><em className={`num ${flat ? "" : diff > 0 ? "up" : "dn"}`}>{flat ? "Sem mudança desde o início" : `${diff > 0 ? "+" : "−"}${nf(pct)}% desde o início`}</em></div>
    {curve && <Line v={curve} />}
    <dl>{stats.map((x) => <div key={x.k}><dt>{x.k}</dt><dd className={`num ${x.tone ?? ""}`}>{x.v}</dd>{x.s && <small>{x.s}</small>}</div>)}</dl>
    <p className="mt-h">{m.how}</p>
    <div className="mt-a">{copy && (on?.demo || on?.real ? <Link href="/automatico" className="lig" aria-label={`Ligado na ${on.demo ? "demo" : "conta real"}. Ver ou desligar`} data-testid="method-on"><Icon name="check" size={18} />Ligado na {on.demo ? "demo" : "conta real"}</Link> : <Link href="/automatico" className="on" data-testid="method-off">Ligar na demo</Link>)}<Link href={`/testar?m=${id}`} data-testid="test-link">Ver no passado</Link></div>
  </section>);
}
