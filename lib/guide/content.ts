/** Aprender = guia do próprio TRADEON: onde fica cada coisa e como usar. Linguagem simples, passos curtos, prints com números.
 *  Não ensina estratégia de trade. Os prints são gerados por scripts/guide-shots.mjs (conta demo com dados simulados); `art` são os desenhos de features/guide/InstallArt.tsx. */
export type Art = "ios1" | "ios2" | "ios3" | "and1" | "and2" | "and3" | "fim";
export interface Step { title: string; text: string; shot?: string; tip?: string; art?: Art }
export const GROUPS = ["Primeiros passos", "Operar", "IA e automático", "Conta e avisos"] as const;
export interface Guide { slug: string; title: string; icon: string; time: string; group: (typeof GROUPS)[number]; summary: string; steps: Step[] }

export const GUIDES: Guide[] = [
  { slug: "comecar", title: "Comece por aqui", icon: "home", time: "3 min", group: "Primeiros passos", summary: "O que é o TRADEON, a tela inicial e onde fica cada coisa.",
    steps: [
      { title: "O que é o TRADEON", text: "É um app para acompanhar o mercado de cripto e operar contratos futuros pela sua corretora, Bybit ou Binance. Você também pode treinar numa conta demo, com dinheiro fictício. Tem gráficos, uma IA que analisa os contratos, robôs e avisos no celular." },
      { title: "Entre ou crie sua conta", text: "Use seu e-mail e uma senha. Criar a conta é grátis.", shot: "login" },
      { title: "A tela Início", text: "É o resumo da sua conta. Os números mostram o que é cada parte:", shot: "inicio", tip: "O cartão mostra sempre a conta em uso. Toque em “Conta demo” ou “Conta real” para trocar." },
      { title: "A barra de baixo", text: "Os 5 atalhos que ficam sempre à mão. O círculo verde é a IA:", shot: "barra" },
      { title: "O menu completo", text: "Toque nos três risquinhos, no alto à esquerda, para ver todas as áreas do app.", shot: "menu" },
      { title: "A lista de mercados", text: "Em Mercados ficam os contratos com o preço e a variação do dia.", shot: "mercados" },
    ] },
  { slug: "instalar", title: "Colocar na tela inicial do celular", icon: "monitor", time: "1 min", group: "Primeiros passos", summary: "Deixe o TRADEON como um app no iPhone ou no Android, sem loja.",
    steps: [
      { title: "iPhone: abra o menu de compartilhar", text: "Abra o TRADEON no Safari. Toque nos três pontinhos e depois em Compartilhar. Em iPhones mais antigos, toque direto no quadrado com a seta para cima.", art: "ios1", tip: "Tem que ser pelo navegador. Se você abriu o link dentro do Instagram ou do WhatsApp, copie o endereço e cole no Safari." },
      { title: "iPhone: toque em “Adicionar à Tela de Início”", text: "Role a lista para baixo até achar essa opção. Se ela não aparecer, toque em “Ver mais” ou em “Editar ações”.", art: "ios2" },
      { title: "iPhone: toque em “Adicionar”", text: "Se aparecer a chave de abrir como app, deixe ligada. Toque em “Adicionar”, no alto à direita.", art: "ios3" },
      { title: "Android: abra o menu do Chrome", text: "Abra o TRADEON no Chrome e toque nos três pontinhos, no alto à direita.", art: "and1" },
      { title: "Android: toque em “Adicionar à tela inicial”", text: "Em alguns aparelhos o nome é “Instalar app”. É a mesma coisa.", art: "and2" },
      { title: "Android: confirme em “Instalar”", text: "O ícone aparece junto dos seus outros apps em alguns segundos.", art: "and3" },
      { title: "Pronto: abra pelo ícone novo", text: "O app abre em tela cheia, sem a barra do navegador. No iPhone, os avisos no celular só funcionam quando você abre por esse ícone.", art: "fim" },
    ] },
  { slug: "demo", title: "Conta demo: treine sem arriscar", icon: "candles", time: "1 min", group: "Primeiros passos", summary: "Crie uma conta com dinheiro fictício e use tudo como se fosse real.",
    steps: [
      { title: "Para que serve", text: "A demo usa os preços reais do mercado, mas o dinheiro é fictício. Ordens, alvo, stop e robôs funcionam igual à conta real. É grátis em todos os planos." },
      { title: "Crie a demo", text: "No Operar ou em Ativos, toque no botão da conta. Escolha o saldo e toque em “Criar e usar a conta demo”.", shot: "demo-criar" },
      { title: "Trocar de conta", text: "Use o mesmo botão para voltar à conta real quando quiser. Um selo mostra quando você está na demo." },
      { title: "Recomeçar do zero", text: "No mesmo lugar, defina um novo saldo e toque em “Reiniciar demo”. Posições, ordens e robôs da demo são apagados." },
    ] },
  { slug: "planos", title: "Planos e créditos da IA", icon: "card", time: "2 min", group: "Primeiros passos", summary: "O que cada plano libera e como os créditos funcionam.",
    steps: [
      { title: "O que cada plano tem", text: "O Free serve para treinar. O Pro libera a sua corretora, os robôs na conta real e mais IA. O Max libera também as Calls VIP ao vivo e os métodos automáticos.", shot: "planos" },
      { title: "Como os créditos funcionam", text: "Cada mensagem para a IA custa 5 créditos e cada análise custa 15. Seu saldo aparece no alto de todas as telas. Toque nele para ver como funciona e como ganhar mais.", shot: "ia-chat", tip: "Se a IA falhar, você não paga. O que sobra não acumula para o outro dia." },
      { title: "Quando eles voltam", text: "Os créditos do dia voltam à meia-noite e os da semana, na segunda-feira, no horário de Brasília." },
      { title: "Trocar ou cancelar", text: "Toque na sua foto, depois em Assinatura. Você pode cancelar quando quiser e continua com acesso até o fim do período pago." },
    ] },
  { slug: "operar", title: "Operar: abrir e acompanhar um trade", icon: "candles", time: "4 min", group: "Operar", summary: "As partes da tela de Operar, como mandar uma ordem e como acompanhar.",
    steps: [
      { title: "O gráfico", text: "Ao abrir o Operar você vê o gráfico do contrato. Os números mostram os botões principais:", shot: "operar-grafico" },
      { title: "A ordem", text: "Toque no ícone de formulário, ao lado do gráfico. Aqui você monta a ordem:", shot: "operar-ordem", tip: "Comece pela demo. Na conta real, o TRADEON pede confirmação antes de enviar e respeita o limite por ordem que você definiu." },
      { title: "Long ou Short", text: "Long ganha se o preço subir. Short ganha se o preço cair. Antes de enviar aparece um resumo com o tamanho, a margem, a liquidação e quanto você pode perder. Confira e confirme." },
      { title: "Sua posição", text: "Depois de executada, a posição aparece embaixo, em “Posições”, com o resultado atualizado:", shot: "operar-posicao", tip: "“Liquidação” é o preço em que a corretora fecha sua posição por falta de margem. Quanto maior a alavancagem, mais perto ela fica." },
      { title: "Alvo e stop", text: "Em “Definir TP/SL” você escolhe onde fechar no lucro (alvo) e onde fechar para limitar o prejuízo (stop). Os atalhos em % calculam o preço para você.", shot: "operar-tpsl" },
      { title: "Fechar", text: "Toque em “Fechar”, escolha 25%, 50%, 75% ou 100% e se fecha agora (mercado) ou num preço (limite). Fechar nunca abre posição nova." },
    ] },
  { slug: "desempenho", title: "Desempenho: seu resultado", icon: "chart", time: "1 min", group: "Operar", summary: "Veja quanto a conta ganhou ou perdeu e o histórico de trades.",
    steps: [
      { title: "Onde fica", text: "No Início, toque em “Desempenho”, no cartão do saldo. Escolha a conta e o período. No gráfico, toque ou arraste para ver o resultado de cada dia. No calendário, os dias verdes tiveram lucro e os vermelhos, perda.", shot: "desempenho" },
      { title: "Como ler", text: "O número grande é o resultado dos trades que já fecharam. O que ainda está aberto aparece separado, em “Em aberto”.", tip: "Acerto alto não basta. Compare o ganho médio com a perda média: perder pouco e ganhar mais vale mais que acertar muito." },
      { title: "Histórico de trades", text: "No fim da tela fica a lista de trades, com a entrada, a saída e o resultado de cada um." },
    ] },
  { slug: "corretora", title: "Conectar sua corretora", icon: "wallet", time: "4 min", group: "Operar", summary: "Ligue sua Bybit ou Binance sem permissão de saque.",
    steps: [
      { title: "Antes de começar", text: "Conectar a corretora é dos planos Pro e Max. Você vai criar uma “chave de API” no site da corretora. Ela é como uma senha só para o TRADEON ler sua conta e, se você quiser, enviar ordens. Ela nunca permite saque." },
      { title: "Crie a chave na corretora", text: "Na Bybit: Perfil → API → Criar nova chave → “Chave gerada pelo sistema”. Marque leitura e “Contratos/Derivativos: Ordens e Posições”. NÃO marque saque nem transferência. Copie a API Key e o API Secret.", tip: "Se a corretora oferecer restringir por IP, deixe sem restrição, ou o TRADEON não consegue acessar." },
      { title: "Cole no TRADEON", text: "Em Ativos → Conta real → Conectar: escolha a corretora, escolha “Acompanhar e enviar ordens”, cole a chave e o segredo e toque em “Validar e conectar”.", shot: "corretora-conectar" },
      { title: "Ligue o envio de ordens", text: "Depois de conectar, o envio de ordens começa DESLIGADO. Em Ativos, defina a perda máxima por trade e ligue. Você pode desligar quando quiser." },
    ] },
  { slug: "ia", title: "TRADEON AI: pergunte e analise", icon: "sparkle", time: "3 min", group: "IA e automático", summary: "Converse com a IA, peça a análise de um gráfico e procure trades.",
    steps: [
      { title: "Converse com a IA", text: "Toque no círculo verde da barra de baixo. Escreva sua pergunta ou use uma das prontas.", shot: "ia-chat" },
      { title: "A resposta", text: "Ela usa dados reais do mercado e mostra o que está a favor e contra. Toque em “Salvar análise” para guardar.", shot: "ia-resposta" },
      { title: "Analise um gráfico", text: "No Operar, abra a aba “IA TRADEON” e toque em “Analisar meu gráfico”. Ela marca as regiões nas velas e desenha a ideia com entrada, stop e alvo. Se não houver um trade bom, ela responde “aguardar”.", shot: "ia-terminal" },
      { title: "Peça uma ideia de trade", text: "Em Oportunidades, escolha o estilo e toque em “Encontrar trade”. A IA procura entre todos os contratos. É dos planos Pro e Max.", shot: "oportunidades" },
      { title: "Quem decide é você", text: "A IA não envia ordens. Você revisa a sugestão e escolhe se quer usar. Ela pode errar." },
    ] },
  { slug: "calls", title: "Calls VIP", icon: "vip", time: "2 min", group: "IA e automático", summary: "Trades publicados pela equipe, com entrada, stop e alvos.",
    steps: [
      { title: "O que são", text: "São trades prontos da equipe, com o preço para entrar, onde sair se der errado e onde realizar o lucro. As calls abertas são do plano Max. No Pro você vê o histórico.", shot: "calls" },
      { title: "Leia uma call", text: "A linha mostra o stop, a entrada, o preço de agora e o alvo. Toque nela para abrir os detalhes.", shot: "calls-card" },
      { title: "Siga ou deixe no automático", text: "Abra a call e use “Operar esta call” para levar os preços para a ordem. Se preferir, ligue a cópia automática e o app abre e fecha por você.", tip: "Não tire o stop. Ele limita o prejuízo quando a call dá errado, e algumas vão dar." },
    ] },
  { slug: "automatico", title: "Automático: deixe operar por você", icon: "bolt", time: "2 min", group: "IA e automático", summary: "Ligue Calls VIP, Bot, Claude e IA 24h e divida o capital entre eles.",
    steps: [
      { title: "Escolha a conta e ligue", text: "Toque na chave do método. Ele salva na hora e continua ligado com o app fechado. É do plano Max.", shot: "automatico" },
      { title: "Como o dinheiro é dividido", text: "O capital é dividido em partes iguais entre os métodos ligados. Em “Quanto usar desta conta” você limita o valor." },
      { title: "Demo ou conta real", text: "Calls VIP podem operar na demo ou na conta real. Bot, Claude e IA 24h ainda estão em teste e só operam na demo." },
      { title: "Para parar", text: "Desligue a chave ou toque em “Desligar tudo”. Os trades já abertos continuam com você, com o stop." },
    ] },
  { slug: "metodos", title: "Bot TRADEON, Claude e IA 24h", icon: "radar", time: "2 min", group: "IA e automático", summary: "Três métodos diferentes, cada um com a própria conta simulada.",
    steps: [
      { title: "Bot TRADEON", text: "Segue a tendência no gráfico de 4 horas, com até 3 trades abertos. Pode passar dias sem operar.", shot: "bot" },
      { title: "Claude", text: "Uma IA que lê o mercado em horários marcados e só entra depois de confirmar numa segunda análise.", shot: "claude" },
      { title: "IA 24h", text: "Lê as criptos mais negociadas o dia todo e registra cada entrada e saída." },
      { title: "O que aparece no seu plano", text: "No Free e no Pro você vê o histórico: trades fechados e resultado. No Max você vê os trades abertos e pode ligar a cópia na sua demo.", tip: "As contas são simuladas, com preços reais. Resultado simulado não garante resultado futuro." },
    ] },
  { slug: "robos", title: "Robôs: crie ou copie", icon: "bot", time: "3 min", group: "IA e automático", summary: "Copie um robô da vitrine ou crie o seu: Grid, DCA, Martingale ou Combo.",
    steps: [
      { title: "Onde fica", text: "No Início, toque em “Robôs”. Na Vitrine estão robôs de outras pessoas; em “Meus robôs”, os seus.", shot: "robos-vitrine" },
      { title: "Os 4 tipos, em uma frase", text: "Grid: compra mais barato e vende mais caro várias vezes dentro de uma faixa de preço. DCA: compra aos poucos se o preço cair e vende tudo num alvo. Martingale: igual ao DCA, mas cada compra é maior que a anterior, e a perda no stop também. Combo: abre vários contratos juntos, com pesos." },
      { title: "Montar com a IA", text: "Nos planos Pro e Max, peça na TRADEON AI ou toque em “Montar com a IA”. Ela procura moedas de oscilação pequena ou média que sobem e descem sem andar muito, e escolhe o lado, o método e as configurações. Memecoin fica só na criação manual. Veja os detalhes, toque em “Copiar robô” e ponha o capital, acima do mínimo que aparece. Custa 15 créditos e não garante lucro." },
      { title: "Criar ou copiar", text: "Escolha a conta (comece pela demo), o contrato e o capital. Todo robô tem stop obrigatório. Na conta real, digite ATIVAR para ligar.", shot: "robos-criar" },
      { title: "Acompanhar e parar", text: "Em “Meus robôs” você vê o resultado, os ciclos e o registro do que o robô fez. “Parar” cancela as ordens dele e fecha a posição. “Parar todos” desliga tudo de uma vez." },
      { title: "Publicar", text: "Nos planos Pro e Max você pode publicar o seu robô na vitrine para outras pessoas copiarem." },
    ] },
  { slug: "testar", title: "Teste no passado", icon: "market", time: "1 min", group: "IA e automático", summary: "Veja quanto um método teria feito no período que você escolher.",
    steps: [
      { title: "Escolha e veja", text: "Marque o método, o período e o valor inicial. A tela mostra o saldo, as perdas e o pior momento.", shot: "testar" },
      { title: "Leia com cuidado", text: "É uma simulação com preços que já aconteceram. Ela ajuda a comparar métodos e a ver o tamanho das quedas, mas não diz quanto você vai ganhar." },
    ] },
  { slug: "avisos", title: "Avisos e alertas de preço", icon: "bell", time: "1 min", group: "Conta e avisos", summary: "Saiba na hora quando um trade abre, fecha ou o preço chega onde você quer.",
    steps: [
      { title: "O que avisa", text: "Ordem executada, alvo, stop, liquidação, robô parado, calls e alertas de preço. Aparece no sino e, se você ativar, no celular." },
      { title: "Criar um alerta de preço", text: "Em Notificações, escolha o contrato, “acima de” ou “abaixo de”, o preço e toque em “Criar alerta”. Marque “Repetir” para avisar toda vez que cruzar.", shot: "alertas" },
      { title: "Ativar no celular", text: "Toque em “Ativar avisos no celular” e permita as notificações. No iPhone, primeiro coloque o TRADEON na tela inicial (veja o guia)." },
    ] },
  { slug: "comunidade", title: "Comunidade, ranking e perfil", icon: "users", time: "2 min", group: "Conta e avisos", summary: "Converse com outras pessoas e acompanhe quem está indo bem.",
    steps: [
      { title: "Conversas e grupos", text: "Entre na conversa Global ou crie um grupo. Links, telefones e pedidos de senha são bloqueados para proteger você de golpe.", shot: "comunidade" },
      { title: "Ranking", text: "Mostra o resultado em porcentagem, nunca em dinheiro. Você entra com 3 trades fechados no período.", shot: "ranking" },
      { title: "Seu perfil e as patentes", text: "Toque na sua foto para editar. A patente sobe com os dias em que você usa o app, não com lucro, para ninguém arriscar mais só para subir. Você pode fechar o perfil quando quiser.", tip: "Ninguém da equipe pede senha, chave ou dinheiro. Se alguém pedir, denuncie." },
    ] },
  { slug: "visual", title: "Mude o visual do app", icon: "sun", time: "1 min", group: "Conta e avisos", summary: "Claro, escuro, verde, preto e branco e outras cores.",
    steps: [
      { title: "Escolha o seu", text: "Em Perfil, abra “Preferências do aplicativo”. Escolha o tema, o visual e a cor. Muda na hora.", shot: "perfil-cores" },
    ] },
  { slug: "seguranca", title: "Segurança da conta", icon: "lock", time: "2 min", group: "Conta e avisos", summary: "Ative o código do app autenticador, obrigatório para operar na conta real.",
    steps: [
      { title: "Por que", text: "Com a verificação em duas etapas, além da senha é preciso um código que só aparece no seu celular. Mesmo que alguém descubra sua senha, não consegue operar." },
      { title: "Instale um app autenticador", text: "Google Authenticator, Microsoft Authenticator ou Authy. Todos são grátis na loja do celular." },
      { title: "Ative no TRADEON", text: "Em Perfil → Segurança, toque em Ativar. Leia o QR code com o app, ou digite a chave, e confirme com o código de 6 números.", shot: "seguranca-2fa" },
      { title: "No dia a dia", text: "Cada aparelho pede o código uma vez e fica liberado por 30 dias. Fechar posição, cancelar ordem, parar robô e a conta demo nunca pedem código." },
    ] },
  { slug: "ganhar", title: "Comece com segurança", icon: "shield", time: "2 min", group: "Conta e avisos", summary: "Um caminho simples para usar o app sem arriscar mais do que deve.",
    steps: [
      { title: "Treine na demo", text: "Use a demo até ficar à vontade: abrir, colocar alvo e stop, fechar, usar a IA e os robôs. Só depois pense na conta real." },
      { title: "Defina quanto aceita perder", text: "Use stop e configure a perda máxima por trade em Ativos. Assim, um dia ruim não vira um mês ruim." },
      { title: "Comece pequeno", text: "Na conta real, use pouco dinheiro e alavancagem baixa. Aumente só se o seu histórico, em Desempenho, mostrar que faz sentido." },
      { title: "Desconfie de ganho fácil", text: "Nenhuma IA, call ou robô acerta sempre. Operar futuros pode fazer você perder o dinheiro investido, e resultado passado não garante o futuro. Nunca use dinheiro que você não pode perder." },
    ] },
];
export const guide = (slug: string) => GUIDES.find((g) => g.slug === slug) ?? null;
