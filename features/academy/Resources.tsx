import type { AcResource } from "@/services/academy";

/** Vídeos e links complementares. Links do YouTube conferidos na data indicada; pesquisas direcionadas quando não há vídeo específico. */
export function Resources({ items, title = "Vídeos recomendados" }: { items: AcResource[]; title?: string }) {
  if (!items.length) return null;
  return (
    <section className="card ac-res" data-testid="ac-resources"><h2 className="cv-h">{title}</h2>
      <ul>{items.map((r) => (
        <li key={r.id}><a href={r.url} target="_blank" rel="noopener noreferrer"><span className={`bd ${r.kind === "video" ? "r" : r.kind === "search" ? "a" : "v"}`}>{r.kind === "video" ? "Vídeo" : r.kind === "search" ? "Pesquisa" : "Leitura oficial"}</span><b>{r.title}</b></a>
          <span className="src">{[r.channel, r.duration, r.verified_at ? `link conferido em ${new Date(r.verified_at + "T12:00:00").toLocaleDateString("pt-BR")}` : null].filter(Boolean).join(" · ")}</span>
          {r.description && <p className="src">{r.description}</p>}</li>))}</ul>
      <p className="src">Conteúdo externo e complementar: a aula escrita é completa mesmo se algum vídeo sair do ar.</p>
    </section>
  );
}
