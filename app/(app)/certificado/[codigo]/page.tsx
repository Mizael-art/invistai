import type { Metadata } from "next";
import Link from "next/link";
import { verifyCertificate } from "@/services/academy";

export const metadata: Metadata = { title: "Validação de certificado — TRADEON Academy", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Página pública de validação (QR Code). Consulta só pelo código exato; mostra o mínimo para conferência. */
export default async function Verify({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params; const code = decodeURIComponent(codigo).toUpperCase().slice(0, 20);
  const v = /^TA-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/.test(code) ? await verifyCertificate(code) : { found: false };
  const d = (s: unknown) => (typeof s === "string" ? new Date(s.length === 10 ? s + "T12:00:00" : s).toLocaleDateString("pt-BR") : "—");
  return (<div className="ac-verify">
    <span className="ac-kicker">TRADEON ACADEMY · Validação de certificado</span>
    {!v ? <p className="note" role="alert">Não foi possível consultar agora. Tente novamente.</p> : !v.found ? (
      <section className="card ac-v no" data-testid="cert-invalid"><h1>Certificado não encontrado</h1><p>Nenhum certificado corresponde ao código <b>{code}</b>. Confira se o código foi digitado exatamente como aparece no certificado.</p></section>
    ) : (
      <section className={`card ac-v ${v.valid ? "ok" : "no"}`} data-testid="cert-result">
        <h1>{v.valid ? "✓ Certificado válido" : "✗ Certificado revogado"}</h1>
        <dl className="ac-gl"><div><dt>Titular</dt><dd>{String(v.full_name)}</dd></div><div><dt>Curso</dt><dd>TRADEON ACADEMY — {String(v.course)}</dd></div>
          <div><dt>Carga horária</dt><dd>{Number(v.hours).toLocaleString("pt-BR")} h</dd></div><div><dt>Data de conclusão</dt><dd>{d(v.completed_at)}</dd></div>
          <div><dt>Data de emissão</dt><dd>{d(v.issued_at)}</dd></div><div><dt>Código</dt><dd>{String(v.code)}</dd></div>
          <div><dt>Status</dt><dd>{v.valid ? "Válido" : `Revogado em ${d(v.revoked_at)}`}</dd></div></dl>
      </section>)}
    <p className="src">Certificado privado de conclusão de curso livre emitido pela TRADEON. Não é diploma reconhecido pelo MEC, certificação profissional regulamentada nem licença para operar no mercado financeiro.</p>
    <Link href="/aprender" className="btn s">Conhecer a TRADEON Academy</Link>
  </div>);
}
