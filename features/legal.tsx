import Link from "next/link";
import { getSupportEmail } from "@/lib/support";
import { PROVIDER, TERMS_DATE } from "@/lib/legal";

/** Quem responde pelo serviço e como falar com ele. */
export function Provider() {
  const mail = getSupportEmail();
  return (<>{PROVIDER && <p><b>{PROVIDER.name}</b>, {PROVIDER.doc}. {PROVIDER.address}.</p>}
    <p>{mail ? <>E-mail: <a href={`mailto:${mail}`}>{mail}</a>. </> : null}Você também encontra o contato em <Link href="/suporte">Suporte</Link>. Respondemos em até 5 dias.</p></>);
}
export const Updated = () => <p className="mt">Vale a partir de {TERMS_DATE}. Escrito para ser lido, sem letra miúda.</p>;
export const LegalLinks = () => <p className="src lg-links"><Link href="/termos">Termos de uso</Link><Link href="/privacidade">Privacidade</Link><Link href="/suporte">Suporte</Link></p>;
