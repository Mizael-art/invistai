"use client";
import { useMemo, useState } from "react";
import Link from "next/link";

export function GlossarySearch({ items }: { items: { term: string; def: string; lesson: string; module: string }[] }) {
  const [q, setQ] = useState("");
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const list = useMemo(() => { const n = norm(q.trim()); return n ? items.filter((i) => norm(i.term).includes(n) || norm(i.def).includes(n)) : items; }, [q, items]);
  return (<>
    <input className="ac-search" type="search" placeholder={`Buscar entre ${items.length} termos…`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar no glossário" />
    <dl className="ac-gl card" data-testid="glossary">{list.map((g) => <div key={g.term}><dt>{g.term}</dt><dd>{g.def} <Link className="src" href={`/aprender/${g.module}/${g.lesson}`}>ver aula</Link></dd></div>)}</dl>
    {!list.length && <p className="note">Nenhum termo encontrado.</p>}
  </>);
}
