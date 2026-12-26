import { Fragment } from "react";
import { DidacticChart } from "./CandleChart";
import { Figure } from "./Figures";
import { RiskCalc } from "./RiskCalc";
import Link from "next/link";

/** Markdown da Academy (subconjunto seguro, sem HTML cru): títulos, parágrafos, listas, tabelas, citações/avisos,
 *  negrito, itálico, código, links https e diretivas ::chart <preset>, ::fig <nome>, ::tool risk-calc | lab-final. */
const CALLOUT: Record<string, { t: string; c: string }> = { atencao: { t: "Atenção", c: "a" }, risco: { t: "Risco", c: "r" }, dica: { t: "Dica", c: "g" }, exemplo: { t: "Exemplo ilustrativo", c: "v" } };

export function inline(s: string, k = "i"): React.ReactNode[] {
  const out: React.ReactNode[] = []; let rest = s; let n = 0;
  const re = /(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(`([^`]+)`)|(\[([^\]]+)\]\(((?:https:\/\/|\/)[^)\s]+)\))/;
  while (rest) {
    const m = re.exec(rest); if (!m) { out.push(rest); break; }
    if (m.index) out.push(rest.slice(0, m.index));
    const key = `${k}${n++}`;
    if (m[2]) out.push(<b key={key}>{m[2]}</b>);
    else if (m[4]) out.push(<em key={key}>{m[4]}</em>);
    else if (m[6]) out.push(<code key={key}>{m[6]}</code>);
    else if (m[8]) out.push(m[9].startsWith("/") ? <Link key={key} href={m[9]}>{m[8]}</Link> : <a key={key} href={m[9]} target="_blank" rel="noopener noreferrer">{m[8]}</a>);
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

export function Md({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n"); const blocks: React.ReactNode[] = []; let i = 0; let k = 0;
  const key = () => `b${k++}`;
  while (i < lines.length) {
    const line = lines[i]; const t = line.trim();
    if (!t) { i++; continue; }
    let m: RegExpExecArray | null;
    if ((m = /^::chart\s+(\S+)/.exec(t))) { blocks.push(<DidacticChart key={key()} name={m[1]} />); i++; continue; }
    if ((m = /^::fig\s+(\S+)/.exec(t))) { blocks.push(<Figure key={key()} name={m[1]} />); i++; continue; }
    if ((m = /^::tool\s+(\S+)/.exec(t))) {
      blocks.push(m[1] === "risk-calc" ? <RiskCalc key={key()} compact /> : m[1] === "lab-final" ? <p key={key()} className="note"><Link href="/aprender/lab?cat=mindset" className="btn s">Abrir os desafios finais no Trading Lab</Link></p> : null); i++; continue;
    }
    if ((m = /^(#{2,4})\s+(.+)$/.exec(t))) { const lv = m[1].length; const H = (lv === 2 ? "h2" : lv === 3 ? "h3" : "h4") as "h2"; blocks.push(<H key={key()}>{inline(m[2])}</H>); i++; continue; }
    if (t.startsWith(">")) {
      const buf: string[] = []; while (i < lines.length && lines[i].trim().startsWith(">")) { buf.push(lines[i].trim().replace(/^>\s?/, "")); i++; }
      const first = /^\[!(\w+)\]\s*(.*)$/.exec(buf[0] ?? ""); const cfg = first ? CALLOUT[first[1]] : null; if (first) buf[0] = first[2];
      blocks.push(<div key={key()} role="note" className={`ac-call ${cfg?.c ?? ""}`}>{cfg && <b className="ac-call-t">{cfg.t}</b>}<p>{inline(buf.join(" "))}</p></div>); continue;
    }
    if (t.startsWith("|")) {
      const rows: string[][] = []; while (i < lines.length && lines[i].trim().startsWith("|")) { const r = lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()); if (!r.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(r); i++; }
      const [head, ...body] = rows;
      blocks.push(<div key={key()} className="tw"><table className="ac-table">{head && head.some(Boolean) && <thead><tr>{head.map((c, j) => <th key={j}>{inline(c, `h${j}`)}</th>)}</tr></thead>}<tbody>{body.map((r, a) => <tr key={a}>{r.map((c, j) => <td key={j}>{inline(c, `c${a}${j}`)}</td>)}</tr>)}</tbody></table></div>); continue;
    }
    if (/^(-|\*)\s+/.test(t) || /^\d+\.\s+/.test(t)) {
      const ordered = /^\d+\./.test(t); const items: string[] = [];
      while (i < lines.length && (/^\s*(-|\*)\s+/.test(lines[i]) || /^\s*\d+\.\s+/.test(lines[i]))) { items.push(lines[i].trim().replace(/^(-|\*|\d+\.)\s+/, "")); i++; }
      const L = ordered ? "ol" : "ul";
      blocks.push(<L key={key()} className="ac-list">{items.map((it, j) => { const cb = /^\[( |x)\]\s+(.*)$/.exec(it); return <li key={j} className={cb ? "cb" : undefined}>{cb ? <><span aria-hidden="true">{cb[1] === "x" ? "☑" : "☐"}</span> {inline(cb[2], `l${j}`)}</> : inline(it, `l${j}`)}</li>; })}</L>); continue;
    }
    const buf: string[] = []; while (i < lines.length && lines[i].trim() && !/^(#{2,4}\s|>|\||::|(-|\*)\s|\d+\.\s)/.test(lines[i].trim())) { buf.push(lines[i].trim()); i++; }
    if (!buf.length) { buf.push(t); i++; }
    blocks.push(<p key={key()}>{inline(buf.join(" "))}</p>);
  }
  return <div className="ac-md">{blocks.map((b, j) => <Fragment key={j}>{b}</Fragment>)}</div>;
}
