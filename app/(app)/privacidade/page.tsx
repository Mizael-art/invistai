import type { Metadata } from "next";
import Link from "next/link";
import { Provider, Updated } from "@/features/legal";

export const metadata: Metadata = { title: "Política de privacidade — TRADEON" };
/** Política de privacidade (LGPD, arts. 9º e 18). Entrou um serviço novo que recebe dados (ex.: pixel de anúncio)? Inclua aqui antes de ligar. */
export default function Privacidade() {
  return (<article className="gd legal">
    <h1>Política de privacidade</h1><Updated />
    <p><b>Resumo:</b> usamos seus dados para o app funcionar. Não vendemos seus dados e hoje não usamos rastreador de anúncio.</p>
    <h2>1. O que guardamos e por quê</h2>
    <div className="tw"><table><thead><tr><th>Dado</th><th>Para quê</th><th>Base na LGPD</th></tr></thead><tbody>
      <tr><td>Nome, e-mail, telefone e senha (guardada de forma que ninguém consegue ler)</td><td>Criar e proteger sua conta e falar com você</td><td>Contrato</td></tr>
      <tr><td>Chave de API da corretora, cifrada</td><td>Ler seu saldo e enviar as ordens que você manda ou liga</td><td>Contrato</td></tr>
      <tr><td>Saldo, posições, ordens e resultados</td><td>Mostrar sua carteira, rodar os robôs e dar suporte</td><td>Contrato</td></tr>
      <tr><td>Perguntas que você faz à IA e as respostas</td><td>Responder e guardar seu histórico</td><td>Contrato</td></tr>
      <tr><td>Nome do perfil, foto, texto do perfil, ID da conta, mensagens, fotos enviadas nas conversas e, se você quiser mostrar, resultado em %</td><td>Comunidade, amigos e ranking</td><td>Contrato</td></tr>
      <tr><td>Registro de ações, tipo de aparelho e endereço IP</td><td>Segurança e prevenção de fraude</td><td>Interesse legítimo e obrigação legal</td></tr>
      <tr><td>Plano, pagamentos e recibos (nunca o número do cartão)</td><td>Cobrança e obrigações fiscais</td><td>Contrato e obrigação legal</td></tr>
      <tr><td>Respostas da pesquisa, se você cancelar e quiser responder</td><td>Melhorar o app</td><td>Seu consentimento</td></tr>
      <tr><td>Endereço de notificação do aparelho</td><td>Mandar avisos, se você ligar</td><td>Seu consentimento</td></tr>
    </tbody></table></div>
    <h2>2. Quem mais vê</h2>
    <ul>
      <li><b>A equipe do TRADEON</b> vê seu cadastro, plano, saldo, posições abertas e se as calls automáticas estão ligadas, para dar suporte e acompanhar o serviço. Ela não vê sua senha nem sua chave de API.</li>
      <li><b>Serviços que fazem o app funcionar:</b> Supabase (banco de dados e login), Vercel (hospedagem), Brevo (envia os e-mails de confirmação, de nova senha e de boas-vindas ao plano; recebe seu e-mail e registra se a mensagem foi entregue e aberta), Google e outros provedores de inteligência artificial (recebem o texto da sua pergunta), a empresa de pagamento, e Apple, Google ou Mozilla (entrega das notificações).</li>
      <li><b>Gráficos, preços e imagens de fora:</b> alguns gráficos vêm da TradingView, os preços ao vivo da Bybit e as fotos das notícias dos próprios sites de notícia. Ao mostrar esse conteúdo, seu aparelho se conecta a eles, que podem ver seu endereço IP e o tipo de navegador. Não enviamos seu nome, e-mail nem saldo. A TradingView pode usar cookies próprios dentro do gráfico dela.</li>
      <li><b>Sua corretora</b>, quando você a conecta.</li>
      <li><b>Outros usuários</b>, o que aparece na comunidade: o nome e a foto do seu perfil, as mensagens que você escreve e, só se você escolher mostrar, seu resultado em porcentagem. Nunca seu e-mail, telefone ou saldo em dinheiro.</li>
      <li><b>Autoridades</b>, quando a lei obrigar.</li>
    </ul>
    <p>Alguns desses serviços guardam dados fora do Brasil. Não escreva senhas, documentos ou dados bancários nas perguntas à IA.</p>
    <h2>3. Por quanto tempo</h2>
    <p>Enquanto sua conta existir. Quando você apaga a conta, cadastro, chaves, conversas, mensagens e histórico são apagados. Só mantemos o que a lei mandar guardar, como registros de pagamento, pelo prazo exigido.</p>
    <h2>4. Seus direitos</h2>
    <ul>
      <li>Saber se temos dados seus, ver, corrigir e receber uma cópia.</li>
      <li>Pedir para apagar, bloquear ou anonimizar o que for desnecessário.</li>
      <li>Saber com quem compartilhamos e retirar um consentimento, como o das notificações.</li>
      <li>Pedir revisão de uma decisão tomada só por sistema automático que afete você.</li>
      <li>Reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</li>
    </ul>
    <p>Dá para corrigir seus dados, desligar avisos, desconectar a corretora e apagar a conta em <Link href="/perfil">Perfil</Link>. Para o resto, escreva para o contato abaixo. É grátis, e a cópia completa dos seus dados sai em até 15 dias.</p>
    <h2>5. Cookies</h2>
    <p>Usamos só os necessários: manter você conectado, reconhecer um aparelho verificado e lembrar tema, idioma e conta escolhida. Se um dia usarmos cookies de anúncio, avisamos aqui e pedimos sua permissão antes.</p>
    <h2>6. Segurança</h2>
    <p>As chaves de API ficam cifradas, a conta real exige verificação em duas etapas e cada pessoa só acessa os próprios dados. Nenhum sistema é infalível: se houver um incidente que possa prejudicar você, avisamos você e a ANPD.</p>
    <h2>7. Menores de idade</h2>
    <p>O TRADEON é para maiores de 18 anos. Se soubermos de uma conta de menor, ela é encerrada e os dados são apagados.</p>
    <h2>8. Quem responde e contato</h2><Provider />
    <p>Se esta política mudar de forma importante, avisamos no app ou por e-mail. Veja também os <Link href="/termos">Termos de uso</Link>.</p>
  </article>);
}
