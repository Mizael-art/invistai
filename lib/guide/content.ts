/** Aprender = guia do próprio TRADEON: onde fica cada coisa e como usar. Linguagem simples, passos curtos, prints com números.
 *  Não ensina estratégia de trade. Os prints são gerados por scripts/guide-shots.py (dados simulados da conta demo). */
export interface Step { title: string; text: string; shot?: string; tip?: string }
export interface Guide { slug: string; title: string; icon: string; time: string; summary: string; steps: Step[] }

export const GUIDES: Guide[] = [
  { slug: "comecar", title: "Comece por aqui", icon: "home", time: "2 min", summary: "O que é o TRADEON, a tela inicial e onde fica cada coisa.",
    steps: [
      { title: "O que é o TRADEON", text: "É um app para acompanhar o mercado de cripto e operar contratos futuros (BTC, ETH, SOL…) pela sua corretora Bybit ou Binance — ou numa conta demo, com dinheiro de mentira. Você tem gráficos, uma IA que analisa os contratos, robôs automáticos e avisos no celular." },
      { title: "Entre ou crie sua conta", text: "Use seu e-mail e uma senha. Criar a conta é grátis.", shot: "login" },
      { title: "A tela Início", text: "É o resumo da sua conta. Os números marcam o que é cada parte:", shot: "inicio", tip: "O cartão mostra sempre a conta em uso. Toque em “Conta real / Conta demo” para trocar." },
      { title: "A lista de mercados", text: "Logo abaixo ficam os contratos com preço e variação do dia. Toque em um para abrir no Operar.", shot: "mercados" },
      { title: "A barra de baixo", text: "Início (resumo), Mercados (lista completa), Operar (gráfico e ordens), IA (pergunte qualquer coisa ao assistente) e Ativos (saldo, posições e histórico da conta)." },
    ] },
  { slug: "demo", title: "Conta demo: treine sem arriscar", icon: "candles", time: "1 min", summary: "Crie uma conta com saldo fictício e use tudo como se fosse real.",
    steps: [
      { title: "Para que serve", text: "A demo usa os preços reais do mercado, mas o dinheiro é de mentira. Ordens, alvo, stop, IA e robôs funcionam igualzinho à conta real. É grátis para todos os planos." },
      { title: "Crie a demo", text: "No Início, em Ativos ou no Operar, toque no botão da conta (“Conta real”). Escolha o saldo e toque em “Criar e usar a conta demo”.", shot: "demo-criar" },
      { title: "Trocar de conta", text: "Toque no mesmo botão para voltar à conta real a qualquer momento. Tudo no app passa a usar a conta escolhida, e um selo amarelo “Demo” mostra quando você está na demo." },
      { title: "Recomeçar do zero", text: "No mesmo lugar, defina um novo saldo e toque em “Reiniciar demo”. Posições, ordens e robôs da demo são apagados." },
    ] },
  { slug: "operar", title: "Operar: abrir e acompanhar uma posição", icon: "candles", time: "4 min", summary: "Partes da tela de Operar, como mandar uma ordem e como acompanhar.",
    steps: [
      { title: "O gráfico", text: "Ao abrir o Operar você vê o gráfico do contrato. Os números mostram os botões principais:", shot: "operar-grafico" },
      { title: "O formulário de ordem", text: "Toque no ícone de formulário (ao lado do gráfico). Aqui você monta a ordem:", shot: "operar-ordem",
        tip: "Comece pela demo. Na conta real o TRADEON pede confirmação antes de enviar e respeita o limite por ordem que você definiu." },
      { title: "Long ou Short", text: "Long ganha se o preço subir; Short ganha se o preço cair. Antes de enviar aparece um resumo com tamanho, margem, liquidação e quanto você pode perder — confira e confirme." },
      { title: "Sua posição", text: "Depois de executada, a posição aparece embaixo, em “Posições”, com o resultado atualizado:", shot: "operar-posicao", tip: "“Liquidação” é o preço em que a corretora fecha sua posição por falta de margem. Quanto maior a alavancagem, mais perto ela fica." },
      { title: "Alvo e stop", text: "Em “Definir TP/SL” você escolhe onde fechar no lucro (alvo) e onde fechar para limitar o prejuízo (stop). Os atalhos em % calculam o preço para você.", shot: "operar-tpsl" },
      { title: "Fechar", text: "Toque em “Fechar”, escolha 25%, 50%, 75% ou 100% e se fecha agora (mercado) ou num preço (limite). Fechar nunca abre posição nova." },
    ] },
  { slug: "ia", title: "IA TRADEON", icon: "sparkle", time: "2 min", summary: "Peça para a IA analisar um contrato e leve a sugestão para a ordem.",
    steps: [
      { title: "Onde fica", text: "No Operar, abra o gráfico, escolha o tempo (15m, 1h…) e toque em “Analisar meu gráfico”, logo embaixo dele.", shot: "ia-terminal" },
      { title: "O que ela responde", text: "Ela marca nas velas a estrutura, a liquidez e os FVGs, desenha a ideia de trade com entrada, stop e alvo e explica cada parte. Sem trade bom, responde “aguardar”. Você também pode perguntar o que quiser na barra embaixo do gráfico." },
      { title: "Usar a sugestão", text: "Toque em “Usar no formulário”: o formulário fica preenchido. Você revisa e decide se envia. A IA nunca envia ordens sozinha." },
      { title: "Oportunidades e Calls", text: "Em Oportunidades a IA procura o melhor trade entre todos os contratos. Em Calls (VIP) chegam sinais confirmados com stop e alvos, e você recebe aviso no celular." },
    ] },
  { slug: "robos", title: "Robôs de trade", icon: "bot", time: "3 min", summary: "Copie um robô da vitrine ou crie o seu (Grid, DCA e Combo).",
    steps: [
      { title: "Onde fica", text: "Toque em “Robôs” no topo do Operar ou no menu. Na Vitrine estão robôs de outros usuários rodando de verdade; em “Meus robôs”, os seus.", shot: "robos-vitrine" },
      { title: "Os 3 tipos, em uma frase", text: "Grid: compra mais barato e vende mais caro várias vezes dentro de uma faixa de preço. DCA: compra aos poucos se o preço cair e vende tudo num alvo. Combo: abre vários contratos juntos com pesos." },
      { title: "Criar ou copiar", text: "Escolha a conta (comece pela demo), o contrato e o capital. Todo robô tem stop obrigatório. Para ligar, digite ATIVAR.", shot: "robos-criar" },
      { title: "Acompanhar e parar", text: "Em “Meus robôs” você vê resultado, ciclos e o registro de tudo que o robô fez. “Parar” cancela as ordens do robô e fecha a posição dele. “Parar todos” desliga tudo de uma vez." },
    ] },
  { slug: "avisos", title: "Avisos e alertas de preço", icon: "bell", time: "1 min", summary: "Receba no celular: ordem executada, alvo, stop, robôs e “BTC abaixo de 60 mil”.",
    steps: [
      { title: "O que avisa", text: "Ordem executada, alvo atingido, stop executado, liquidação, robô parado e alertas de preço. Aparece no sino, na tela e — se você ativar — no celular." },
      { title: "Criar um alerta de preço", text: "Em Notificações, escolha o contrato, “acima de” ou “abaixo de”, o preço e toque em Criar alerta. Marque “Repetir” para avisar toda vez que cruzar.", shot: "alertas" },
      { title: "Ativar no celular", text: "Toque em “Ativar avisos no celular” e permita as notificações. No iPhone, primeiro instale o TRADEON na Tela de Início (veja o guia “Instalar no celular”)." },
    ] },
  { slug: "corretora", title: "Conectar sua corretora", icon: "wallet", time: "4 min", summary: "Ligue sua Bybit ou Binance com segurança (sem permissão de saque).",
    steps: [
      { title: "Antes de começar", text: "Conectar a corretora é dos planos Pro e Max. Você vai criar uma “chave de API” no site da corretora: é como uma senha só para o TRADEON ler sua conta e, se você quiser, enviar ordens. Ela nunca permite saque." },
      { title: "Crie a chave na corretora", text: "Na Bybit: Perfil → API → Criar nova chave → “Chave gerada pelo sistema”. Marque leitura e “Contratos/Derivativos — Ordens e Posições”. NÃO marque saque nem transferência. Copie a API Key e o API Secret.", tip: "Se a corretora oferecer restringir por IP, deixe sem restrição ou o TRADEON não consegue acessar." },
      { title: "Cole no TRADEON", text: "Em Ativos → Conta real → Conectar: escolha a corretora, “Ler e operar”, cole a chave e o segredo e toque em Conectar.", shot: "corretora-conectar" },
      { title: "Ligue o envio de ordens", text: "Depois de conectar, o envio de ordens começa DESLIGADO. Em Ativos, defina seus limites (perda máxima por ordem, ordens por dia, alavancagem máxima), digite ENVIAR ORDENS e ligue. Você pode desligar quando quiser." },
    ] },
  { slug: "seguranca", title: "Segurança da conta (2FA)", icon: "lock", time: "2 min", summary: "Ative o código do app autenticador — obrigatório para operar na conta real.",
    steps: [
      { title: "Por que", text: "Com a verificação em duas etapas, além da senha é preciso um código que só aparece no seu celular. Mesmo que alguém descubra sua senha, não consegue operar sua corretora." },
      { title: "Instale um app autenticador", text: "Google Authenticator, Microsoft Authenticator ou Authy — todos grátis na loja do celular." },
      { title: "Ative no TRADEON", text: "Perfil → Segurança → Ativar. Leia o QR code com o app (ou digite a chave) e confirme com o código de 6 números.", shot: "seguranca-2fa" },
      { title: "No dia a dia", text: "Cada aparelho pede o código uma vez e fica liberado por 30 dias. Fechar posição, cancelar ordem, parar robô e a conta demo nunca pedem código. Em Perfil → Segurança você vê o histórico de tudo que foi feito na conta." },
    ] },
  { slug: "instalar", title: "Instalar no celular (grátis)", icon: "monitor", time: "1 min", summary: "Coloque o TRADEON na tela inicial como um app — sem loja.",
    steps: [
      { title: "iPhone", text: "Abra o TRADEON no Safari → toque em Compartilhar (quadrado com seta) → “Adicionar à Tela de Início” → Adicionar. Abra pelo ícone novo: assim os avisos no celular funcionam." },
      { title: "Android", text: "Abra no Chrome → menu ⋮ → “Instalar app” (ou “Adicionar à tela inicial”) → Instalar." },
      { title: "Personalize", text: "Em Perfil → Cor do app você troca a cor de destaque (dourado, verde, azul, roxo…).", shot: "perfil-cores" },
    ] },
  { slug: "ganhar", title: "Como o TRADEON ajuda você a ganhar", icon: "target", time: "2 min", summary: "Um jeito simples de usar o app, com riscos sob controle.",
    steps: [
      { title: "1. Treine na demo", text: "Use a demo até entender o app: abrir, colocar alvo e stop, fechar, usar a IA e os robôs. Só passe para a conta real quando estiver confortável." },
      { title: "2. Use as ferramentas para decidir", text: "IA TRADEON, Oportunidades e Calls mostram entrada, stop e alvo com o motivo. Você não precisa adivinhar: revise a sugestão e decida." },
      { title: "3. Proteja cada operação", text: "Defina stop e limites na conta: perda máxima por ordem, alavancagem máxima e ordens por dia. Assim um dia ruim não vira um mês ruim." },
      { title: "4. Automatize com robôs", text: "Robôs rodam 24h no servidor, mesmo com o celular desligado. Comece copiando um robô da vitrine na demo e acompanhe os resultados." },
      { title: "5. Fique de olho pelo celular", text: "Ative os avisos e crie alertas de preço: você é avisado quando algo acontece, sem precisar ficar olhando a tela." },
      { title: "Importante", text: "Operar futuros envolve risco de perder o dinheiro investido, e resultado passado não garante resultado futuro. O TRADEON é uma ferramenta: as decisões são suas. Nunca use dinheiro que você não pode perder." },
    ] },
];
export const guide = (slug: string) => GUIDES.find((g) => g.slug === slug) ?? null;
