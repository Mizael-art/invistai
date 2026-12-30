import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { PC_SETUP } from "@/lib/desktop";

export const metadata: Metadata = { title: "TRADEON para PC", description: "Baixe o TRADEON para Windows: terminal profissional com gráfico completo, IA, scanner e laboratório de estratégias." };
const HAS: [string, string][] = [["Gráfico profissional", "17 tipos de gráfico, tempos de 1 segundo a 1 mês, 96 indicadores sem limite, mais de 50 ferramentas de desenho, Fibonacci com os seus níveis, cores e fundo do seu jeito, replay e até 8 gráficos juntos."], ["IA que desenha", "Peça em português e ela marca suportes, tendência, FVG, order blocks e Fibonacci com desenhos comuns, que você move, muda e apaga."], ["Scanner", "Procura quase 100 estratégias prontas, ou as suas, em todas as moedas da Bybit. Mostra confluências e o raio-X de cada moeda."], ["Laboratório", "Crie estratégias com blocos, conversa ou script. Teste com taxa, escorregão e velas que o estudo não viu, otimize e acompanhe ao vivo em simulação."], ["Mercado e order flow", "Regime, força, correlação, preços em três corretoras, footprint, delta, livro e liquidações ao vivo."], ["Alertas", "De preço e de estratégia. Avisam no Windows e no celular, mesmo com o app fechado."]];
export default function Baixar() {
  return (<>
    <section className="card" style={{ display: "grid", gap: 14, justifyItems: "start", padding: "32px 26px" }}>
      <img src="/icons/tradeonai-192.png" alt="" width={72} height={72} style={{ borderRadius: 18 }} />
      <h1 style={{ margin: 0 }}>TRADEON para PC</h1>
      <p className="mt" style={{ margin: 0, maxWidth: "58ch" }}>Um terminal profissional de trading para Windows, com a sua mesma conta e o seu mesmo plano. Tem tudo o que o site tem e ferramentas que só existem nele.</p>
      <a className="btn" href={PC_SETUP} data-testid="pc-download"><Icon name="monitor" size={18} />Baixar para Windows</a>
      <p className="src" style={{ margin: 0 }}>Windows 10 ou 11, 64 bits. Cerca de 110 MB. Atualiza sozinho.</p>
    </section>
    <section className="card"><h2>O que só o app de PC tem</h2><dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: "18px 28px", margin: 0 }}>{HAS.map(([t, d]) => <div key={t}><dt style={{ fontWeight: 700 }}>{t}</dt><dd className="mt" style={{ margin: "4px 0 0", lineHeight: 1.5 }}>{d}</dd></div>)}</dl><p className="src">Resultados de testes são do passado e não garantem o futuro. O app não envia ordens sozinho a partir de estratégias do laboratório.</p></section>
    <section className="card"><h2>Como instalar</h2>
      <ol style={{ display: "grid", gap: 10, paddingLeft: 20, margin: 0, lineHeight: 1.55 }}>
        <li>Abra o arquivo <b>TRADEON-Setup.exe</b>, que fica na pasta Downloads.</li>
        <li>O Windows pode mostrar “O Windows protegeu o seu PC”, porque o instalador ainda não tem assinatura digital paga. Se você baixou por esta página, clique em <b>Mais informações</b> e depois em <b>Executar assim mesmo</b>.</li>
        <li>O TRADEON abre sozinho e deixa um ícone na área de trabalho. Entre com a sua conta.</li>
      </ol></section>
    <section className="card"><h2>Bom saber</h2>
      <ul style={{ display: "grid", gap: 8, paddingLeft: 20, margin: 0, lineHeight: 1.55 }}>
        <li>Ctrl+K busca qualquer moeda, tela ou ação. Ctrl+N abre outra janela, para usar em mais de um monitor.</li>
        <li>Ao fechar, ele continua ao lado do relógio para avisar dos seus alertas. Dá para desligar isso clicando no ícone com o botão direito.</li>
        <li>Estratégias, scripts, diário e áreas de trabalho ficam na sua conta. Os desenhos ficam em cada aparelho.</li>
        <li>Só para celular ou navegador? O <Link href="/trade">gráfico do site</Link> continua igual.</li>
      </ul></section>
  </>);
}
