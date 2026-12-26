import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Termos de uso e aviso de risco — TRADEON" };
/** Termos de uso e aviso de risco em linguagem simples. Texto-base: deve ser revisado por um advogado antes de campanhas. */
export default function Termos() {
  return (<article className="gd legal">
    <h1>Termos de uso e aviso de risco</h1><p className="mt">Última atualização: dezembro de 2026. Resumo em linguagem simples.</p>
    <h2>1. O que o TRADEON é</h2>
    <p>O TRADEON é uma ferramenta de software: mostra dados de mercado, análises da IA, sinais (Calls), robôs automáticos e uma conta demo, e pode enviar ordens à <b>sua</b> conta na corretora (Bybit ou Binance) quando você conecta uma chave de API e liga o envio de ordens. O TRADEON não é corretora, banco, gestora nem consultoria de valores mobiliários, não recebe nem guarda seu dinheiro e nunca tem permissão de saque.</p>
    <h2>2. Aviso de risco</h2>
    <ul>
      <li>Operar contratos futuros com alavancagem é de alto risco: você pode perder todo o valor colocado em margem, e perdas podem acontecer rápido.</li>
      <li>Análises da IA, Oportunidades, Calls e robôs são informação e automação, <b>não</b> recomendação personalizada de investimento. Resultados passados — inclusive de robôs públicos e do histórico de sinais — não garantem resultados futuros.</li>
      <li>Preços, execução, taxas, funding e liquidação são da corretora. Falhas de internet, da corretora ou do servidor podem atrasar ou impedir ordens, avisos e robôs.</li>
      <li>Use apenas dinheiro que você pode perder. Na dúvida, use a conta demo.</li>
    </ul>
    <h2>3. Suas responsabilidades</h2>
    <ul>
      <li>Toda ordem real é confirmada por você, os robôs só rodam depois que você digita ATIVAR, e as calls VIP automáticas só funcionam depois que você liga. As decisões e os resultados são seus.</li>
      <li>Proteja sua conta: senha forte, verificação em duas etapas (obrigatória para a conta real) e chave de API <b>sem</b> permissão de saque.</li>
      <li>Ao publicar um robô na vitrine, você autoriza que outras pessoas vejam os parâmetros e o desempenho dele (sem seus dados pessoais) e o copiem.</li>
      <li>Cumpra as regras da sua corretora e as leis do seu país, inclusive sobre impostos.</li>
    </ul>
    <h2>4. Planos e cancelamento</h2>
    <p>Recursos pagos (PRO, VIP, MAX) são descritos em <Link href="/assinatura">Assinatura</Link>. Você pode cancelar quando quiser; o acesso segue até o fim do período pago.</p>
    <h2>5. Dados e privacidade</h2>
    <p>Guardamos o mínimo para o app funcionar: conta, preferências, histórico de ações e as chaves de API cifradas. Com a corretora conectada, a equipe do TRADEON vê seu saldo, suas posições abertas e se as calls automáticas estão ligadas, para dar suporte e acompanhar o serviço. Não vendemos seus dados. Você pode apagar sua conta e desconectar a corretora a qualquer momento.</p>
    <h2>6. Contato</h2><p>Dúvidas: <Link href="/suporte">Suporte</Link>.</p>
  </article>);
}
