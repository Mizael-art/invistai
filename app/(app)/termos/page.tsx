import type { Metadata } from "next";
import Link from "next/link";
import { Provider, Updated } from "@/features/legal";
import { brl, COST, CREDITS, PLANS } from "@/lib/plans";

export const metadata: Metadata = { title: "Termos de uso e aviso de risco — TRADEON" };
/** Termos de uso. Descrevem o que o app faz hoje: mudou o app, mude aqui e a versão em lib/legal.ts. Revisão por advogado recomendada. */
export default function Termos() {
  return (<article className="gd legal">
    <h1>Termos de uso</h1><Updated />
    <section className="legal-risk" aria-labelledby="risco"><h2 id="risco">Aviso de risco: leia antes de tudo</h2>
      <ul>
        <li><b>Você pode perder dinheiro, inclusive tudo o que colocar.</b> Futuros com alavancagem são de alto risco, e a perda pode ser rápida.</li>
        <li><b>Ninguém aqui promete lucro.</b> Resultado passado, teste no passado, conta demo e ranking não garantem resultado futuro.</li>
        <li>O stop ajuda, mas pode ser executado em um preço pior que o marcado quando o mercado se move rápido.</li>
        <li>Use só dinheiro que não vai fazer falta. Na dúvida, fique na conta demo.</li>
      </ul></section>
    <h2>1. O que é o TRADEON</h2>
    <p>É um software. Ele mostra dados de mercado, análises feitas por inteligência artificial, trades publicados pela equipe (Calls VIP), robôs, uma conta demo com dinheiro fictício, aulas e uma comunidade. Se você conectar a sua corretora, também envia ordens para a <b>sua</b> conta nela.</p>
    <p>O TRADEON não é corretora, banco nem gestora. Não recebe, não guarda e não consegue sacar o seu dinheiro: ele fica na corretora que você escolheu.</p>
    <h2>2. Análises, Calls e robôs não são conselho para o seu caso</h2>
    <p>O conteúdo é o mesmo para todos. Não considera sua renda, seus objetivos nem quanto risco você aguenta. A inteligência artificial erra e pode dar informação incompleta. Decidir se entra, com quanto e quando sair é com você.</p>
    <h2>3. Quem pode usar</h2>
    <p>Você precisa ter 18 anos ou mais e informar dados verdadeiros. A conta é pessoal: não empreste nem venda o acesso.</p>
    <h2>4. Conta demo e conta real</h2>
    <ul>
      <li><b>Demo:</b> dinheiro fictício com preços reais. O resultado na conta real pode ser diferente por causa de taxas, velocidade e falta de liquidez.</li>
      <li><b>Real:</b> exige a sua corretora conectada e a verificação em duas etapas. Crie a chave de API <b>sem permissão de saque</b> e nunca envie sua senha da corretora a ninguém, nem à nossa equipe.</li>
      <li>Preço, taxa, liquidação e regras da operação são da corretora. Antes de abrir conta em uma corretora, principalmente estrangeira, confira se ela tem autorização para oferecer esse produto no Brasil.</li>
    </ul>
    <h2>5. O que opera sozinho</h2>
    <ul>
      <li>Nada automático começa sem você ligar. Depois de ligado, <b>o app abre e fecha trades sem perguntar de novo</b>, até você desligar.</li>
      <li>Hoje, Bot, Claude e IA 24h operam só na conta demo. Calls VIP automáticas (Max) e robôs (Pro e Max) podem operar na conta real.</li>
      <li>Ao desligar, os trades já abertos continuam na sua conta. Acompanhe ou feche por conta própria.</li>
      <li>Internet, corretora, provedores ou o próprio app podem falhar e atrasar ordens, stops e avisos. Não deixe de acompanhar suas posições na corretora.</li>
    </ul>
    <h2>6. Planos, preço e renovação</h2>
    <ul>
      <li>O plano Free é grátis. Pro: {brl(PLANS.pro.priceCents)} por mês ou {brl(PLANS.pro.yearCents)} por ano. Max: {brl(PLANS.max.priceCents)} por mês ou {brl(PLANS.max.yearCents)} por ano. O que cada um inclui está em <Link href="/assinatura">Assinatura</Link>.</li>
      <li>A IA funciona com créditos: cada mensagem custa {COST.message}, cada análise custa {COST.analysis} e cada robô montado pela IA custa {COST.bot}. O Free tem {CREDITS.free.day} por dia; o Pro, {CREDITS.pro.day} por dia e até {CREDITS.pro.week!.toLocaleString("pt-BR")} por semana; o Max, {CREDITS.max.day} por dia e até {CREDITS.max.week!.toLocaleString("pt-BR")} por semana. Créditos não usados não acumulam e não viram dinheiro.</li>
      <li>Indicação: você ganha 3 Reset Coins quando a pessoa que usou o seu código paga o primeiro plano. Se ela receber o dinheiro de volta, as moedas são retiradas. Reset Coins renovam os créditos, não vencem, não valem dinheiro e não podem ser vendidas. Contas falsas ou combinadas para ganhar moedas podem perder o prêmio.</li>
      <li><b>A assinatura renova sozinha</b> no fim de cada período, no mesmo valor, até você cancelar.</li>
      <li>Se o preço subir, avisamos com pelo menos 30 dias. O novo valor só vale na renovação seguinte, e você pode cancelar antes.</li>
      <li>A mensalidade paga o software. Perdas em trades e taxas da corretora são à parte.</li>
    </ul>
    <h2>7. Cancelar e receber o dinheiro de volta</h2>
    <ul>
      <li><b>Até 7 dias depois de assinar:</b> você pode desistir sem dar motivo e recebe todo o valor pago de volta. Peça pelo <Link href="/suporte">Suporte</Link>.</li>
      <li><b>Depois disso:</b> cancele quando quiser em Assinatura, sem multa. O acesso segue até o fim do período pago.</li>
      <li>Se um recurso pago ficar indisponível por falha nossa, você tem os direitos do Código de Defesa do Consumidor, inclusive o abatimento ou a devolução proporcional.</li>
    </ul>
    <h2>8. Comunidade e robôs públicos</h2>
    <ul>
      <li>Seja respeitoso. É proibido ofender, assediar, enganar, prometer lucro, vender sinais, pedir dinheiro, senha ou chave, divulgar links suspeitos ou conteúdo ilegal.</li>
      <li>Podemos remover mensagens e suspender quem desrespeitar as regras. Use os três pontinhos para denunciar.</li>
      <li>Toda conta já faz parte da comunidade. O nome e a foto do seu perfil e as mensagens que você escreve aparecem para os outros. Seu resultado em porcentagem começa escondido e só aparece se você escolher mostrar.</li>
      <li>Ao publicar um robô, você permite que outras pessoas vejam os parâmetros e o desempenho dele e o copiem. O que outros usuários dizem é opinião deles, não do TRADEON.</li>
    </ul>
    <h2>9. O que não pode</h2>
    <p>Tentar invadir ou sobrecarregar o app, copiar o sistema, revender o conteúdo, usar robôs para extrair dados, criar contas falsas ou usar o TRADEON para algo ilegal, como manipular preços.</p>
    <h2>10. Marcas e conteúdo</h2>
    <p>A marca, o código, as aulas e as análises são do TRADEON. Seu conteúdo continua seu: você só nos autoriza a mostrá-lo dentro do app. Bybit, Binance, Claude, ChatGPT, Gemini e outras marcas são dos seus donos. Citar essas marcas não significa parceria.</p>
    <h2>11. Suspensão e encerramento</h2>
    <p>Você pode apagar sua conta quando quiser em <Link href="/perfil">Perfil</Link>. Podemos suspender uma conta por fraude, risco à segurança ou quebra destes termos. Sempre que possível avisamos antes, dizemos o motivo e você pode responder pelo Suporte.</p>
    <h2>12. Nossa responsabilidade</h2>
    <p>Respondemos por falhas do nosso serviço, como manda a lei. Não respondemos por movimento do mercado, por decisões suas, por falhas da corretora ou por resultado diferente do esperado. <b>Nada nestes termos tira um direito que o Código de Defesa do Consumidor garante a você.</b></p>
    <h2>13. Mudanças nestes termos</h2>
    <p>Se mudarmos algo importante, avisamos no app ou por e-mail antes de valer. Se você é assinante e não concordar, pode cancelar e receber de volta a parte do período que não usou.</p>
    <h2>14. Seus dados</h2>
    <p>O que guardamos, por que e como apagar está na <Link href="/privacidade">Política de privacidade</Link>.</p>
    <h2>15. Lei e contato</h2>
    <p>Vale a lei brasileira. Se houver disputa, você pode usar a Justiça da cidade onde mora.</p><Provider />
  </article>);
}
