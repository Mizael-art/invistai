import QRCode from "qrcode";

/** Certificado de conclusão (visual). O documento de verdade é o registro no banco: a validação pública confere pelo código. */
export async function CertificateView({ name, course, hours, issuedAt, completedAt, code, url, revoked }: { name: string; course: string; hours: number; issuedAt: string; completedAt: string; code: string; url: string; revoked?: boolean }) {
  const qr = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#080D0B", light: "#00000000" } });
  const d = (s: string) => new Date(s.length === 10 ? s + "T12:00:00" : s).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  return (
    <div className={`ac-cert ${revoked ? "revoked" : ""}`} data-testid="certificate">
      <div className="ac-cert-geo" aria-hidden="true"><span /><span /><span /></div>
      <div className="ac-cert-top"><span className="ac-cert-logo">TRADEON<b>.</b></span><span className="ac-cert-acad">ACADEMY</span></div>
      <p className="ac-cert-kicker">TRADEON ACADEMY — CERTIFICATE OF COMPLETION</p>
      <h2 className="ac-cert-title">CERTIFICATE OF COMPLETION</h2>
      <p className="ac-cert-text">Certificamos que</p>
      <p className="ac-cert-name">{name}</p>
      <p className="ac-cert-text">concluiu o programa <b>TRADEON ACADEMY — {course}</b>, cumprindo os requisitos educacionais e avaliações estabelecidos pela plataforma.</p>
      <div className="ac-cert-facts"><div><span>Carga horária concluída</span><b>{hours.toLocaleString("pt-BR")} h</b></div><div><span>Conclusão</span><b>{d(completedAt)}</b></div><div><span>Emissão</span><b>{d(issuedAt)}</b></div></div>
      <div className="ac-cert-foot">
        <div className="ac-cert-sign"><span className="ac-cert-line" /><b>TRADEON</b><small>Assinatura institucional</small></div>
        <div className="ac-cert-seal" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#E39A2D" strokeWidth="3" /><circle cx="50" cy="50" r="38" fill="none" stroke="#080D0B" strokeWidth="1" strokeDasharray="2 3" /><path d="M33 51l11 11 23-25" fill="none" stroke="#080D0B" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></svg><small>Concluído</small></div>
        <div className="ac-cert-qr"><span dangerouslySetInnerHTML={{ __html: qr }} /><small>Código de validação<br /><b>{code}</b></small></div>
      </div>
      <p className="ac-cert-motto">TRADEON ACADEMY · Learn. Practice. Evolve.</p>
      <p className="ac-cert-legal">Certificado privado de conclusão de curso livre emitido pela TRADEON. Não é diploma reconhecido pelo MEC, certificação profissional regulamentada nem licença para operar ou recomendar investimentos. Valide em {url.replace(/^https?:\/\//, "")}.</p>
      {revoked && <div className="ac-cert-void">REVOGADO</div>}
    </div>
  );
}
