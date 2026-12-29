import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { PC_SETUP } from "@/lib/desktop";

export const metadata: Metadata = { title: "TRADEON para PC", description: "Baixe o TRADEON para Windows: o mesmo app do site, em janela própria e com avisos." };
export default function Baixar() {
  return (<>
    <section className="card" style={{ display: "grid", gap: 14, justifyItems: "start", padding: "32px 26px" }}>
      <img src="/icons/tradeonai-192.png" alt="" width={72} height={72} style={{ borderRadius: 18 }} />
      <h1 style={{ margin: 0 }}>TRADEON para PC</h1>
      <p className="mt" style={{ margin: 0, maxWidth: "56ch" }}>O mesmo TRADEON do site, em uma janela própria no Windows. Mesma conta, mesmos planos, e sempre na versão mais nova sem precisar baixar de novo.</p>
      <a className="btn" href={PC_SETUP} data-testid="pc-download"><Icon name="monitor" size={18} />Baixar para Windows</a>
      <p className="src" style={{ margin: 0 }}>Windows 10 ou 11, 64 bits. Cerca de 110 MB.</p>
    </section>
    <section className="card"><h2>Como instalar</h2>
      <ol style={{ display: "grid", gap: 10, paddingLeft: 20, margin: 0, lineHeight: 1.55 }}>
        <li>Abra o arquivo <b>TRADEON-Setup.exe</b>, que fica na pasta Downloads.</li>
        <li>O Windows pode mostrar “O Windows protegeu o seu PC”, porque o instalador ainda não tem assinatura digital paga. Se você baixou por esta página, clique em <b>Mais informações</b> e depois em <b>Executar assim mesmo</b>.</li>
        <li>O TRADEON abre sozinho e deixa um ícone na área de trabalho. Entre com a sua conta.</li>
      </ol></section>
    <section className="card"><h2>O que muda no PC</h2>
      <ul style={{ display: "grid", gap: 8, paddingLeft: 20, margin: 0, lineHeight: 1.55 }}>
        <li>Avisos do Windows quando uma ordem executa, um alvo ou stop é atingido ou um alerta de preço dispara, enquanto o app estiver aberto.</li>
        <li>Atalhos: Ctrl+G abre o <Link href="/grafico">Gráfico</Link>, F11 tela cheia, F5 atualiza.</li>
        <li>Os desenhos e estratégias do gráfico ficam guardados em cada aparelho. Os do navegador não aparecem no app de PC.</li>
      </ul></section>
  </>);
}
