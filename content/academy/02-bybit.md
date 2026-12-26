@@module m02-bybit
code: Módulo 02
title: Primeiros Passos na Bybit
subtitle: Conta, segurança, carteiras, depósitos, redes e transferências — com as regras atuais para quem mora no Brasil.
level: iniciante
pass_pct: 70
exam_size: 12
completion: Concluir todas as aulas e atingir pelo menos 70% na avaliação do módulo.
objective: Criar e proteger uma conta na corretora pelos canais oficiais.
objective: Entender a diferença entre Conta de Financiamento (Funding) e Conta de Trading Unificada (UTA).
objective: Depositar, transferir e sacar sem errar rede, endereço ou memo.
objective: Saber quais produtos estão disponíveis para residentes no Brasil e por quê.
@description
Este módulo usa a Bybit como exemplo de corretora porque ela é uma das maiores do mundo e é a referência das Calls VIP do TRADEON. **As telas e os procedimentos da Bybit mudam com frequência**: as ilustrações deste módulo são **esquemáticas** (não são capturas de tela reais) e cada aula aponta para o artigo oficial da Central de Ajuda, que é sempre a fonte final. Conteúdo conferido em 29/11/2026.

> [!atencao] Desde 2026 a Bybit atende residentes no Brasil por uma **entidade local**, seguindo as regras do Banco Central. Produtos não permitidos localmente — entre eles **derivativos (futuros, perpétuos e opções)** — ficaram restritos para residentes. A aula 2 explica isso em detalhe. A TRADEON não ensina a contornar restrições de região, residência ou elegibilidade.
@videos
- Guia oficial: Tudo o que você precisa saber para começar a usar a Bybit | Bybit — Central de Ajuda | https://www.bybit.com/pt-PT/help-center/article/Everything-You-Need-to-Know-to-Get-Started-on-Bybit | Artigo oficial com os primeiros passos. | | 2026-11-29
- Guia oficial: Como proteger sua conta Bybit | Bybit Learn | https://www.bybit.com/pt-BR/learn/bybit-guide/protect-your-bybit-account | Guia oficial em português sobre cadastro e segurança. | | 2026-11-29
- Pesquisa direcionada: tutorial Bybit em português | YouTube (pesquisa) | https://www.youtube.com/results?search_query=bybit+tutorial+portugu%C3%AAs+2026 | Prefira vídeos recentes; telas antigas podem estar desatualizadas. | |

@@lesson m02-l01-o-que-e-bybit
title: O que é a Bybit?
minutes: 6
objective: Conhecer a Bybit e entender por que ela é usada como exemplo nesta formação.
@body
## Uma exchange global de cripto
A Bybit é uma exchange de criptoativos fundada em 2018, com sede em Dubai. Segundo comunicados da própria empresa em 2026, atende mais de 80 milhões de usuários em mais de 180 países e regiões, oferecendo mercado à vista (Spot), derivativos, produtos de rendimento (Earn), P2P e cartão — **com disponibilidade que varia por país**.

## Por que usamos a Bybit como exemplo
- Grande liquidez nos principais pares (BTC/USDT, ETH/USDT).
- Interface semelhante à de outras grandes corretoras: aprender aqui ajuda a usar qualquer uma.
- As Calls VIP do TRADEON usam os tickers no formato da Bybit (ex.: BTCUSDT).

## O que você deve saber antes
1. **Regras por região**: o mesmo site mostra produtos diferentes conforme o país de residência informado no cadastro e na verificação.
2. **Corretora não é banco**: não há garantia do FGC para saldo em exchange.
3. **Telas mudam**: sempre confirme o passo a passo atual na Central de Ajuda oficial.

> [!dica] Endereço oficial: **bybit.com**. Salve nos favoritos e acesse sempre por ali ou pelo aplicativo baixado da loja oficial.
@summary
- Exchange global de cripto, com produtos que variam por região.
- Usada como exemplo por liquidez e por ser a referência das Calls VIP.
- Saldo em corretora não tem garantia do FGC; telas mudam com frequência.
@glossary
Exchange: plataforma de negociação de criptoativos.
FGC: Fundo Garantidor de Créditos, que protege alguns investimentos bancários no Brasil — não cobre corretoras de cripto.
Ticker: código de negociação de um ativo ou par (ex.: BTCUSDT).
@quiz
? [tf] Saldos em exchanges de cripto têm garantia do FGC.
- ( ) Verdadeiro :: O FGC cobre produtos bancários específicos, não exchanges.
- (x) Falso :: Não há garantia do FGC para saldos em corretoras de cripto.
= Por isso a escolha da corretora e a segurança da conta são tão importantes.
? Por que é importante confirmar os procedimentos na Central de Ajuda oficial?
- (x) Porque as telas e regras mudam com frequência :: A fonte oficial é sempre a referência final.
- ( ) Porque vídeos são proibidos :: Vídeos ajudam, mas podem estar desatualizados.
- ( ) Porque a Bybit não muda nada há anos :: Ela muda com frequência.
= Procedimento desatualizado é causa comum de erro.

@@lesson m02-l02-brasil
title: Bybit para quem mora no Brasil: o que mudou em 2026
minutes: 10
objective: Entender a migração de residentes no Brasil para a entidade local e quais produtos ficaram restritos.
@intro
Esta é a aula mais importante do módulo para quem mora no Brasil. Ela explica o que mudou, por que mudou e o que a formação vai fazer a respeito.
@body
## O contexto regulatório
Em novembro de 2025 o Banco Central publicou as Resoluções BCB nº 519, 520 e 521, que regulam as **prestadoras de serviços de ativos virtuais**. As regras começaram a valer em fevereiro de 2026, e empresas que já atuavam no país tiveram até **30 de outubro de 2026** para pedir autorização.

## O que a Bybit comunicou
No comunicado oficial "Important update for Bybit users in Brazil", a Bybit informou que residentes no Brasil elegíveis seriam **migrados para uma nova entidade da Bybit sediada no Brasil**, com estas datas principais:

| Data (2026) | O que acontece |
|---|---|
| 4 de agosto | parte dos usuários precisa completar ou atualizar a verificação de identidade |
| 21 de agosto | prazo para as atualizações de KYC/KYB solicitadas |
| 21 de setembro | posições abertas em produtos não permitidos são liquidadas; moedas fiduciárias não suportadas viram USDT |
| 24 de setembro | migração para a entidade brasileira; endereços de depósito mudam |
| 29 de outubro | prazo final de abertura de conta na entidade local |

Usuários que cumpriram os requisitos mantêm acesso aos **produtos permitidos pela regulação brasileira**. Reportagens especializadas (Livecoins, TechCripto, Cointimes, maio de 2026) listaram como restritos para residentes: **derivativos (futuros, perpétuos e opções), negociação com margem, empréstimos, Copy Trading e vários produtos de Trading Bot**. Os serviços em moeda fiduciária passaram a suportar apenas **BRL**. A própria Bybit, em páginas de promoções, cita o Brasil entre as regiões onde a negociação de derivativos é proibida.

> [!atencao] Depois da migração, os **endereços de depósito mudaram**. Enviar cripto para um endereço antigo pode causar perda dos fundos. Gere sempre um endereço novo na tela de depósito antes de cada transferência.

## E a "conta internacional"?
O comunicado diz que brasileiros que **moram fora do Brasil** não entram na migração, desde que comprovem endereço no exterior. Isso vale para quem **realmente reside fora do país**.

> [!risco] Informar país de residência falso, usar comprovante de endereço que não é seu, VPN para simular outro país ou "trocar a região" da conta para acessar produtos proibidos para residentes viola os termos da corretora e as regras locais. A conta pode ser bloqueada e os fundos retidos. **A TRADEON não ensina nem incentiva isso.**

## Como esta formação lida com isso
- Você aprende **como Futures funcionam** (Módulo 03) porque é conhecimento essencial para entender o mercado, as Calls VIP e os riscos.
- A prática de Futures acontece no **Trading Lab** e no simulador da Academy, sem dinheiro real e sem conectar corretora.
- Para operar qualquer produto com dinheiro real, use **apenas corretoras e produtos em que você esteja legalmente habilitado**, conforme sua residência.
- Regras podem mudar de novo. Confira sempre os comunicados oficiais em **announcements.bybit.com** e o site do Banco Central.
@summary
- Desde 2026, residentes no Brasil são atendidos por uma entidade local da Bybit.
- Derivativos, margem, Copy Trading e vários bots ficaram restritos para residentes.
- Endereços de depósito mudaram em 24/09/2026: gere um endereço novo sempre.
- "Conta internacional" só vale para quem realmente mora no exterior; a TRADEON não ensina contornar restrições.
@glossary
Entidade local: empresa do grupo constituída no país para atender residentes sob as regras locais.
KYB: verificação de empresas (Know Your Business).
Resolução BCB 519/520/521: normas do Banco Central sobre prestadoras de serviços de ativos virtuais.
@videos
- Important update for Bybit users in Brazil | Bybit — Comunicado oficial | https://announcements.bybit.com/en/article/important-update-for-bybit-users-in-brazil--art1501e51cfacf/ | Comunicado oficial com o cronograma de migração. | | 2026-11-29
- Bybit vai migrar usuários brasileiros para entidade local e restringir produtos | Livecoins | https://livecoins.com.br/bybit-vai-migrar-usuarios-brasileiros-para-entidade-local-e-restringir-produtos-com-novas-regras-no-brasil/ | Reportagem com a lista de produtos restritos. | | 2026-11-29
- Regulação cripto no Brasil: o que muda a partir de 30 de outubro de 2026 | Mercado Bitcoin (blog) | https://www.mercadobitcoin.com.br/blog/mb-explica/regulacao-cripto-no-brasil-o-que-muda/ | Explicação do marco regulatório do BCB. | | 2026-11-29
@quiz
? Segundo o comunicado oficial, quem fica fora da migração para a entidade brasileira?
- ( ) Qualquer pessoa que troque o país no cadastro :: Informar residência falsa viola os termos.
- (x) Brasileiros que realmente moram fora do Brasil e comprovam endereço no exterior :: É a exceção prevista.
- ( ) Quem usa VPN :: Usar VPN para simular outra região viola os termos.
= A exceção é para residência real no exterior, comprovada.
? Qual destes produtos foi reportado como restrito para residentes no Brasil?
- (x) Contratos futuros e perpétuos :: Derivativos ficaram restritos para residentes.
- ( ) Acesso à Central de Ajuda :: Não há restrição a isso.
- ( ) Verificação de identidade :: Ela passou a ser exigida, não restrita.
= Derivativos, margem, Copy Trading e vários bots foram listados como restritos.
? [tf] Depois da migração, é seguro enviar cripto para o endereço de depósito antigo que você salvou.
- ( ) Verdadeiro :: Os endereços mudaram com a migração.
- (x) Falso :: Gere um endereço novo; o antigo pode levar à perda dos fundos.
= Sempre copie o endereço na hora, na tela de depósito.

@@lesson m02-l03-site-oficial
title: Como acessar o site oficial com segurança
minutes: 6
objective: Acessar a corretora sem cair em sites falsos e usar os recursos oficiais de verificação.
@body
## Os golpes mais comuns
- Anúncios patrocinados que levam a sites falsos com o mesmo visual.
- Mensagens de "suporte" no WhatsApp, Telegram ou Instagram.
- E-mails falsos pedindo para "confirmar a conta" em um link.

## Como acessar do jeito certo
1. Digite **bybit.com** no navegador e salve nos favoritos.
2. No celular, baixe o aplicativo **apenas** pela App Store ou Google Play, conferindo o desenvolvedor.
3. Confira o cadeado e o endereço completo antes de digitar a senha.
4. Ative o **código antiphishing** (aula 7): ele aparece em todos os e-mails verdadeiros da Bybit.
5. Na dúvida sobre um site, canal ou pessoa, use o **Bybit Authenticity Check**, ferramenta oficial citada na Central de Ajuda para verificar canais.

::fig phishing-check

> [!risco] Nenhum atendente legítimo pede sua senha, seu código 2FA ou acesso remoto ao seu computador.
@summary
- Acesse sempre por bybit.com ou pelo app oficial.
- Desconfie de anúncios, mensagens e links recebidos.
- Use o código antiphishing e o Authenticity Check.
@glossary
Phishing: golpe que imita uma página ou mensagem oficial para roubar dados.
Código antiphishing: código pessoal que aparece em e-mails verdadeiros da corretora.
@videos
- Recursos de segurança adicionais (Central de Ajuda) | Bybit — Central de Ajuda | https://www.bybit.com/pt-BR/help-center/article/How-to-Enhance-Your-Account-Security | Lista oficial de recursos de segurança, incluindo o Authenticity Check. | | 2026-11-29
@quiz
? Qual é a forma mais segura de entrar na corretora?
- (x) Digitar o endereço oficial ou usar o app da loja oficial :: Evita sites falsos.
- ( ) Clicar no primeiro anúncio da busca :: Anúncios podem levar a sites falsos.
- ( ) Usar o link enviado por um "atendente" no WhatsApp :: Canal típico de golpe.
= O caminho mais seguro é sempre o que você mesmo digita.
? [tf] Um atendente oficial pode pedir seu código 2FA para "validar" sua conta.
- ( ) Verdadeiro :: Nunca. O 2FA é só seu.
- (x) Falso :: Quem pede o código é golpista.
= Nenhum suporte legítimo pede senha ou código 2FA.

@@lesson m02-l04-criar-conta
title: Como criar uma conta
minutes: 7
objective: Conhecer as etapas de cadastro descritas no guia oficial da Bybit.
@body
## Etapas descritas no guia oficial
O guia oficial "Como criar uma conta na Bybit" descreve o cadastro por e-mail ou número de celular, no site ou no aplicativo. Em resumo:

::fig bybit-signup

1. Acesse o site oficial (ou abra o app oficial) e toque em **Criar conta**.
2. Escolha **e-mail** ou **celular**. O guia também cita cadastro com conta Google, Apple ou Telegram.
3. Selecione seu **país de residência** — informe o verdadeiro. Se os serviços não estiverem disponíveis no seu país, o app avisa e não deixa continuar.
4. Crie uma **senha forte** e única (não use a mesma de outros sites).
5. Digite o **código de verificação** enviado ao e-mail ou SMS.
6. O campo de **código de indicação** é opcional.

> [!atencao] Cada pessoa pode ter **uma** conta verificada. Um e-mail ou telefone só pode ser usado em uma conta. Promoções de cadastro têm regras e restrições por região: leia os termos antes de contar com qualquer bônus.

## Depois do cadastro
A conta recém-criada ainda não pode fazer quase nada: a **verificação de identidade (KYC)** é obrigatória para usar os produtos (próxima aula).
@summary
- Cadastro por e-mail ou celular, no site oficial ou no app oficial.
- Informe seu país de residência real.
- Senha forte e única; código de verificação; indicação é opcional.
- Uma conta verificada por pessoa.
@glossary
Código de indicação: código opcional que liga a sua conta a quem indicou.
Senha forte: senha longa, única, com letras, números e símbolos.
@videos
- Cadastro na Bybit: como criar uma conta | Bybit Learn | https://www.bybit.com/pt-BR/learn/bybit-guide/create-a-bybit-account | Guia oficial em português. | | 2026-11-29
@quiz
? Que país você deve informar no cadastro?
- (x) O seu país de residência real :: Os produtos e as regras dependem dele.
- ( ) Um país com mais produtos disponíveis :: Informação falsa viola os termos e pode bloquear a conta.
- ( ) Qualquer um, depois dá para trocar :: Residência é verificada no KYC.
= A residência define quais regras e produtos se aplicam a você.
? [tf] O código de indicação é obrigatório para criar a conta.
- ( ) Verdadeiro :: O guia oficial informa que é opcional.
- (x) Falso :: Pode ser deixado em branco.
= O campo existe, mas não é obrigatório.

@@lesson m02-l05-kyc
title: Como realizar a verificação de identidade (KYC)
minutes: 8
objective: Entender os níveis de KYC e os cuidados para não ter a verificação recusada.
@body
## Por que existe
KYC (*Know Your Customer*) é exigência regulatória contra lavagem de dinheiro e fraude. Segundo a Central de Ajuda, a verificação de pelo menos o **nível Padrão** é obrigatória para todos os produtos e serviços da Bybit. Ela também facilita recuperar a conta se você perder o acesso.

## Níveis descritos na Central de Ajuda
| Nível | O que pede |
|---|---|
| Padrão | documento de identidade + reconhecimento facial |
| Avançado | comprovante de endereço |
| Pro | diligência reforçada (casos específicos) |

Para residentes no Brasil, a migração de 2026 passou a exigir verificação mais completa, que pode incluir comprovante de residência. Documentos aceitos para brasileiros, segundo as reportagens sobre a migração: **RG ou CNH**.

::fig bybit-kyc

## Passo a passo (resumo do guia oficial)
1. Ícone de perfil → **Conta** → **Verificação de identidade**.
2. Escolha o país emissor e o tipo de documento.
3. Fotografe o documento (frente e verso, sem reflexo, dentro da validade).
4. Faça o reconhecimento facial.
5. Se pedido, envie comprovante de endereço com **no máximo três meses**.
6. O resultado chega por e-mail.

## Motivos comuns de recusa
Foto borrada ou cortada, documento vencido, comprovante antigo ou em nome de outra pessoa, dados diferentes entre cadastro e documento.

> [!risco] Nunca use documento de outra pessoa nem "compre" conta verificada. Além de crime, você perde qualquer proteção sobre os fundos.
@summary
- KYC Padrão é obrigatório para usar a Bybit.
- Níveis: Padrão (documento + rosto), Avançado (endereço), Pro (diligência reforçada).
- Foto nítida, documento válido e comprovante recente evitam recusa.
@glossary
KYC: verificação de identidade do cliente.
Comprovante de endereço: documento recente que mostra onde você mora (conta de consumo, extrato bancário).
@videos
- Como completar a verificação de identidade individual (KYC) | Bybit — Central de Ajuda | https://www.bybit.com/en/help-center/article/How-to-Complete-Individual-KYC-Verification | Guia oficial (em inglês, com versões em outros idiomas). | | 2026-11-29
- Razões para falhas na verificação KYC | Bybit — Central de Ajuda | https://www.bybit.com/pt-PT/help-center/article/Common-Reasons-and-Solutions-for-KYC-Verification-Failures | Lista oficial de motivos de recusa e soluções. | | 2026-11-29
@quiz
? Qual nível de KYC é obrigatório para usar os produtos da Bybit, segundo a Central de Ajuda?
- (x) Pelo menos o nível Padrão :: Documento de identidade e reconhecimento facial.
- ( ) Nenhum :: A verificação é obrigatória.
- ( ) Somente o nível Pro :: O Pro é para casos específicos.
= O nível Padrão é o mínimo para operar.
? Qual destes é um motivo comum de recusa?
- ( ) Documento dentro da validade :: Isso é o correto.
- (x) Comprovante de endereço com mais de três meses :: Documentos antigos são recusados.
- ( ) Foto nítida e completa :: Isso evita recusas.
= Confira datas, nitidez e se os dados batem com o cadastro.

@@lesson m02-l06-2fa
title: Como configurar a autenticação de dois fatores (2FA)
minutes: 7
objective: Ativar o Google Authenticator na conta e guardar a frase de recuperação corretamente.
@body
## O que é 2FA
Autenticação de dois fatores exige **algo que você sabe** (senha) e **algo que você tem** (um código de 6 dígitos gerado no celular, que muda a cada 30 segundos). Mesmo que alguém descubra sua senha, não entra sem o código.

## Passo a passo (resumo do guia oficial)
::fig bybit-2fa

1. Vá até a página de **Segurança** da conta (no site: bybit.com/app/user/security).
2. Ao lado de **Google Two Factor Authentication**, clique em **Configurações**.
3. Instale o app oficial **Google Authenticator** (App Store ou Google Play).
4. No app, toque em **+** → **Ler código QR** e escaneie o QR que aparece na tela da Bybit.
5. **Anote a Frase-Chave de Recuperação (RKP)** e guarde em local seguro e offline. Ela é necessária para vincular o 2FA em um celular novo.
6. Digite o código de 6 dígitos e confirme.

## Cuidados
- A Central de Ajuda recomenda **desativar a sincronização** da conta no Google Authenticator para mais segurança.
- Erro "código inválido" geralmente é diferença de horário do celular: ative o horário automático.
- Prefira app autenticador a SMS: chips podem ser clonados.

> [!risco] Quem tiver sua frase de recuperação do 2FA pode recriar seus códigos. Nunca fotografe, nunca envie por mensagem.
@summary
- 2FA = senha + código temporário do celular.
- Página de Segurança → Google Authenticator → ler QR → guardar a RKP → confirmar.
- Desative a sincronização e mantenha o horário do celular automático.
@glossary
2FA: autenticação de dois fatores.
Google Authenticator: aplicativo que gera códigos temporários de 6 dígitos.
RKP: Recovery Key Phrase, frase para recuperar o vínculo do autenticador.
@videos
- Como vincular o 2FA do Google Authenticator | Bybit — Central de Ajuda | https://www.bybit.com/pt-BR/help-center/article/How-to-Bind-Your-Account-2FA-via-Google-Authenticator | Guia oficial em português. | | 2026-11-29
@quiz
? Por que um app autenticador é mais seguro que SMS?
- (x) Porque o código é gerado no aparelho e não depende do chip, que pode ser clonado :: SIM swap é um golpe comum.
- ( ) Porque não precisa de celular :: Precisa, sim.
- ( ) Porque o código nunca muda :: Ele muda a cada 30 segundos.
= Autenticador local reduz o risco de clonagem de chip.
? O que fazer com a Frase-Chave de Recuperação do 2FA?
- ( ) Enviar para o suporte guardar :: Ninguém deve ter essa frase.
- (x) Anotar e guardar em local seguro e offline :: Ela permite recriar seus códigos.
- ( ) Tirar print e deixar na galeria :: Galeria pode ser sincronizada ou acessada por terceiros.
= Tratar a RKP como a chave do cofre.

@@lesson m02-l07-proteger-conta
title: Como proteger a conta
minutes: 7
objective: Ativar as camadas extras de segurança recomendadas pela própria corretora.
@body
## Camadas recomendadas pela Central de Ajuda
O artigo oficial de recursos de segurança lista, entre outros:
1. **Google 2FA** (aula anterior).
2. **Senha de fundos**: senha diferente da de login, exigida para saques e movimentações.
3. **Passkey**: login com biometria do aparelho.
4. **Código antiphishing**: aparece em todos os e-mails verdadeiros.
5. **Dispositivos confiáveis**: revise a lista e remova o que não reconhecer.
6. **Bloqueio de saque para endereço novo**: impede saque imediato para endereços recém-cadastrados.
7. **Desativar a conta em caso de atividade suspeita**.

::fig security-layers

## Hábitos que protegem mais que qualquer recurso
- E-mail da corretora com 2FA também (o e-mail é a porta de recuperação da conta).
- Não instale programas de acesso remoto a pedido de ninguém.
- Não use computadores públicos para acessar a conta.
- Use uma **lista de endereços confiáveis** para saques.
@summary
- Ative 2FA, senha de fundos, passkey, código antiphishing e bloqueio para endereços novos.
- Revise dispositivos confiáveis.
- Proteja também o e-mail cadastrado.
@glossary
Senha de fundos: segunda senha exigida para movimentar fundos.
Passkey: credencial de login baseada em biometria ou PIN do aparelho.
Whitelist de saque: lista de endereços autorizados para receber saques.
@quiz
? Para que serve a senha de fundos?
- (x) Ser exigida em saques e movimentações, além da senha de login :: Mais uma barreira contra invasores.
- ( ) Substituir o 2FA :: Ela complementa, não substitui.
- ( ) Recuperar a senha de login :: Não tem essa função.
= Camadas independentes dificultam o roubo de fundos.
? [tf] Proteger o e-mail cadastrado com 2FA também é importante.
- (x) Verdadeiro :: O e-mail é usado para recuperar a conta.
- ( ) Falso :: Um e-mail invadido pode abrir a porta da conta.
= O elo mais fraco costuma ser o e-mail.

@@lesson m02-l08-interface
title: Como conhecer a interface
minutes: 7
objective: Reconhecer as áreas principais da corretora: mercados, negociação, ativos e conta.
@body
## As áreas que você mais vai usar
::fig exchange-layout

| Área | O que tem |
|---|---|
| Mercados | lista de pares, preço, variação, volume |
| Negociar | Spot e, onde permitido, derivativos |
| Ativos (Assets) | saldos, depósito, saque, transferência e histórico |
| Conta / Perfil | verificação, segurança, API, preferências |

## A tela de negociação
Quase todas as corretoras organizam a tela de negociação do mesmo jeito:
1. **Gráfico** no centro (normalmente com ferramentas no estilo TradingView).
2. **Livro de ofertas** e **últimos negócios** ao lado.
3. **Painel de ordens** à direita: comprar/vender, tipo de ordem, preço, quantidade.
4. **Ordens e posições** embaixo: ordens abertas, histórico, posições.

> [!dica] No aplicativo, a Bybit oferece versões de interface diferentes. O guia oficial "Tudo o que você precisa saber para começar" indica os produtos recomendados para iniciantes. Use o modo mais simples até se acostumar.
@summary
- Mercados, Negociar, Ativos e Conta são as áreas principais.
- Tela de negociação: gráfico, livro, painel de ordens e posições.
@glossary
Painel de ordens: área onde se define lado, tipo, preço e quantidade da ordem.
Últimos negócios: lista das negociações que acabaram de acontecer.
@quiz
? Onde ficam depósito, saque e transferência?
- ( ) No gráfico :: O gráfico mostra preços.
- (x) Na área de Ativos (Assets) :: É onde ficam saldos e movimentações.
- ( ) No livro de ofertas :: O livro mostra ordens do mercado.
= Movimentação de fundos fica sempre em Ativos.
? O painel de ordens serve para:
- (x) Definir compra ou venda, tipo de ordem, preço e quantidade :: É onde a ordem é montada.
- ( ) Ver o histórico de depósitos :: Isso fica em Ativos.
- ( ) Configurar o 2FA :: Isso fica em Segurança.
= Cada área tem uma função; saber onde está evita erros.

@@lesson m02-l09-mercados-ativos
title: Como localizar os mercados e identificar os ativos
minutes: 7
objective: Ler um par de negociação e não confundir ativos com nomes parecidos.
@body
## Pares de negociação
Em cripto, negocia-se sempre **um ativo contra outro**: em **BTC/USDT**, o primeiro (BTC) é o ativo **base** e o segundo (USDT) é a moeda de **cotação**. "BTC/USDT = 60.000" quer dizer que 1 BTC custa 60.000 USDT.

## Spot x Perpétuo no nome
- **BTC/USDT** (com barra): normalmente o mercado **Spot**.
- **BTCUSDT** com a marcação "Perpétuo" ou "Perp": contrato de **derivativo** (onde permitido).
As Calls VIP do TRADEON usam o formato **BTCUSDT**, que identifica o contrato perpétuo.

## Como não errar o ativo
1. Pesquise pelo **ticker** e confira o **nome completo** do projeto.
2. Cuidado com tokens de nome parecido e com versões "embrulhadas" (ex.: WBTC é um token que representa BTC em outra rede, não é o próprio BTC).
3. Olhe o **volume**: o par verdadeiro e principal costuma ter o maior volume.
4. Desconfie de moedas recém-listadas sem histórico — liquidez baixa e volatilidade extrema.

> [!exemplo] Ilustrativo: ETH/USDT = 3.000 e ETH/BTC = 0,05. No segundo par, o preço do ETH está expresso em BTC, não em dólar.
@summary
- Par = base/cotação: BTC/USDT é o preço do BTC em USDT.
- Barra costuma indicar Spot; "Perp" indica contrato perpétuo.
- Confira nome, rede e volume para não errar o ativo.
@glossary
Par de negociação: combinação de dois ativos negociados entre si.
Ativo base: o ativo que está sendo comprado ou vendido no par.
Moeda de cotação: a moeda em que o preço é expresso.
Token embrulhado: token que representa outro ativo em uma rede diferente.
@quiz
? Em ETH/USDT, qual é a moeda de cotação?
- ( ) ETH :: ETH é o ativo base.
- (x) USDT :: O preço do ETH está expresso em USDT.
- ( ) Nenhuma :: Todo par tem base e cotação.
= Base/cotação: o segundo é a "régua" do preço.
? [tf] WBTC e BTC são exatamente o mesmo ativo.
- ( ) Verdadeiro :: WBTC é uma representação de BTC em outra rede.
- (x) Falso :: São ativos diferentes, com riscos próprios.
= Tokens embrulhados dependem de um custodiante e de uma ponte.

@@lesson m02-l10-carteiras
title: Como funciona a carteira da corretora
minutes: 8
objective: Entender a Conta de Financiamento (Funding), a Conta de Trading Unificada (UTA) e para que serve cada uma.
@body
## Duas contas dentro da sua conta
Segundo a Central de Ajuda, uma conta Bybit é formada por uma **Conta de Financiamento (Funding)** e uma **Conta de Trading Unificada (UTA)**.

::fig bybit-accounts

| Conta | Para que serve |
|---|---|
| Funding (Financiamento) | receber depósitos de cripto, fazer saques, P2P, cartão e alguns produtos |
| UTA (Trading Unificada) | negociar: o saldo aqui é usado nas ordens de Spot e, onde permitido, de derivativos |

## Regras importantes
- **Depósitos de cripto entram na Funding.** Dá para ativar a transferência automática para a UTA depois do crédito.
- **Saques saem da Funding.** Para sacar, primeiro transfira da UTA para a Funding.
- Transferir entre Funding e UTA é interno, imediato e sem taxa de rede.
- Ativos podem ficar "congelados" em situações como ordens P2P, saques em andamento ou revisão de risco.

> [!dica] Se você depositou e "o saldo não aparece" na tela de negociação, quase sempre ele está na Funding. Basta transferir para a UTA (aula 17).
@summary
- Funding: depósitos, saques e serviços.
- UTA: saldo usado para negociar.
- Depósito cai na Funding; saque sai da Funding; transferência interna é imediata.
@glossary
Conta de Financiamento (Funding): conta da Bybit para depósitos, saques e serviços.
UTA: Unified Trading Account, conta usada para negociar.
Saldo congelado: saldo temporariamente indisponível por uma operação em andamento.
@videos
- Guia completo da Conta de Financiamento | Bybit — Central de Ajuda | https://www.bybit.com/en-GB/help-center/article/Funding-Account | Artigo oficial sobre a Funding Account. | | 2026-11-29
@quiz
? Você depositou USDT e não vê o saldo na tela de negociação. O que provavelmente aconteceu?
- (x) O saldo está na Conta de Financiamento e precisa ser transferido para a UTA :: Depósitos de cripto entram na Funding.
- ( ) O depósito foi perdido :: Primeiro confira a Funding.
- ( ) A corretora cobrou 100% de taxa :: Não é isso.
= Verifique sempre a Funding antes de se preocupar.
? De qual conta saem os saques de cripto?
- ( ) UTA :: É preciso transferir para a Funding antes.
- (x) Funding :: O botão de saque fica na Conta de Financiamento.
- ( ) De qualquer uma :: O guia oficial indica a Funding.
= Saque sempre a partir da Funding.

@@lesson m02-l11-deposito
title: Como realizar um depósito
minutes: 8
objective: Depositar cripto e entender como funcionam depósitos em reais pela entidade local.
@body
## Depósito de cripto
1. **Ativos** → **Depositar** → escolha a moeda (ex.: USDT).
2. Escolha a **rede** (ex.: TRC20, ERC20, BEP20, Solana). **Ela precisa ser a mesma na corretora de origem.**
3. Copie o **endereço** (e o **memo/tag**, se a moeda exigir).
4. Na carteira ou corretora de origem, faça o saque para esse endereço e essa rede.
5. Aguarde as **confirmações de rede**. O tempo varia por rede.

::fig network-check

## Depósito em reais (BRL)
Para residentes no Brasil, os serviços em moeda fiduciária passaram a aceitar **somente BRL**, e o comunicado oficial informa que, a partir de 22/10/2026, os serviços de BRL exigem **prova de vida** e **abertura de conta de pagamento** na entidade local. Siga o fluxo que aparece no app e confira as instruções atuais na Central de Ajuda.

Outro caminho comum é o **P2P**: você compra USDT de outra pessoa dentro da plataforma, que segura a cripto em garantia até o pagamento ser confirmado. Use só o fluxo dentro do app, nunca combine pagamento por fora.

> [!risco] Endereços de depósito mudaram na migração de 24/09/2026. Nunca reutilize um endereço salvo antigo: gere o endereço na hora.
@summary
- Cripto: moeda → rede → endereço (+ memo) → saque na origem → confirmações.
- A rede precisa ser igual dos dois lados.
- BRL para residentes passa pela entidade local, com prova de vida e conta de pagamento.
- P2P só pelo fluxo interno da plataforma.
@glossary
Rede (blockchain): sistema pelo qual a transferência viaja (ex.: TRC20, ERC20).
Memo/Tag: identificador extra exigido por algumas moedas para creditar o depósito na conta certa.
Confirmações: número de blocos que precisam ser registrados após a transação.
P2P: negociação entre pessoas dentro da plataforma, com garantia intermediada.
@quiz
? Ao depositar USDT, qual cuidado é essencial?
- (x) Usar a mesma rede na origem e no destino :: Rede diferente pode causar perda dos fundos.
- ( ) Escolher a rede mais cara :: Não é o custo que importa, é a compatibilidade.
- ( ) Ignorar o memo :: Se a moeda exige memo, sem ele o depósito pode não ser creditado.
= Rede + endereço + memo precisam estar corretos.
? [tf] No P2P, é seguro combinar o pagamento por fora da plataforma.
- ( ) Verdadeiro :: Fora do fluxo, você perde a proteção da garantia.
- (x) Falso :: Use sempre o fluxo dentro do app.
= A proteção do P2P só existe dentro do processo oficial.

@@lesson m02-l12-transferir-cripto
title: Como transferir criptomoedas
minutes: 8
objective: Fazer um saque para outra carteira ou corretora com segurança.
@body
## Saque externo, passo a passo
1. Transfira o saldo da UTA para a **Funding** (se necessário).
2. **Ativos** → **Sacar** → **Saque de cripto** → escolha a moeda.
3. Cole o **endereço de destino** (copiado da tela de depósito do destino, na hora).
4. Escolha a **mesma rede** que o destino aceita.
5. Preencha o **memo/tag**, se exigido.
6. Confira a **taxa de saque** e o valor que vai chegar.
7. Confirme com **2FA** e senha de fundos.

## Transferência interna
O guia oficial explica que a **Transferência Interna** envia ativos para outra conta Bybit (por e-mail, UID ou celular do destinatário) **instantaneamente e sem taxa de saque**, sem passar pela blockchain.

## O teste pequeno
Na primeira vez que usar um endereço ou rede novos, envie um **valor pequeno**, confirme que chegou e só depois envie o restante. Custa uma taxa a mais e evita a perda definitiva.

> [!risco] Transações em blockchain são irreversíveis. Endereço errado ou rede errada podem significar perda permanente, sem como a corretora desfazer.
@summary
- Saque sai da Funding, com endereço, rede e memo corretos.
- Transferência interna entre contas Bybit é instantânea e sem taxa de saque.
- Primeiro envio em endereço novo: valor pequeno de teste.
@glossary
Saque: envio de ativos da corretora para fora dela.
Transferência interna: envio entre contas da mesma corretora, fora da blockchain.
UID: número de identificação da conta na corretora.
@videos
- Saques de cripto via transferência interna | Bybit — Central de Ajuda | https://www.bybit.com/en/help-center/article/How-to-Withdraw-Assets-via-Internal-Transfer | Guia oficial sobre transferência interna. | | 2026-11-29
@quiz
? Qual é a vantagem da transferência interna entre contas Bybit?
- (x) É instantânea e sem taxa de saque :: Não passa pela blockchain.
- ( ) Pode ser desfeita a qualquer momento :: Confira antes; trate como definitiva.
- ( ) Não exige nenhum dado do destinatário :: Exige e-mail, UID ou celular.
= Interna = mesma corretora, sem rede.
? Por que fazer um envio de teste pequeno?
- ( ) Porque a corretora exige :: Não é obrigatório.
- (x) Para confirmar endereço e rede antes de arriscar o valor total :: Blockchain é irreversível.
- ( ) Para ganhar bônus :: Não há relação.
= Um teste custa pouco perto do risco de perder tudo.

@@lesson m02-l13-rede-endereco
title: Como identificar a rede correta e conferir endereço e rede antes de transferir
minutes: 9
objective: Escolher a rede certa e fazer a conferência dupla antes de qualquer envio.
@body
## A mesma moeda em várias redes
O USDT, por exemplo, existe em várias redes. É como uma encomenda que pode ir por transportadoras diferentes: **o remetente e o destinatário precisam usar a mesma**.

| Rede | Formato típico do endereço | Observação |
|---|---|---|
| Tron (TRC20) | começa com **T** | taxas baixas |
| Ethereum (ERC20) | começa com **0x** | taxas mais altas |
| BNB Smart Chain (BEP20) | começa com **0x** | mesmo formato do ERC20 — atenção! |
| Solana | letras e números, sem 0x | rápida |

> [!atencao] ERC20 e BEP20 têm endereços **com o mesmo formato (0x...)**. A carteira aceita colar o endereço, mas se a rede estiver errada o envio pode se perder. Confirme a **rede**, não só o formato.

## Conferência dupla (checklist)
::fig network-check

1. Copie o endereço **da tela de depósito do destino**, na hora.
2. Confira os **4 primeiros e os 4 últimos caracteres** depois de colar (malwares trocam endereços copiados).
3. Confira se a **rede** é a mesma dos dois lados.
4. A moeda exige **memo/tag**? Preencha.
5. O valor **mínimo de depósito** do destino foi respeitado?
6. Primeira vez? **Teste pequeno**.

## Tempo de confirmação
Cada rede exige um número de **confirmações** antes de creditar. Algumas levam segundos; outras, dezenas de minutos. Acompanhe pelo **hash (TxID)** da transação no explorador da rede.
@summary
- A rede tem de ser igual na origem e no destino.
- ERC20 e BEP20 têm o mesmo formato de endereço: confira a rede.
- Checklist: copiar na hora, conferir início/fim, rede, memo, mínimo, teste.
- Acompanhe pelo TxID.
@glossary
TxID (hash): identificador único de uma transação na blockchain.
Explorador de blocos: site para consultar transações de uma rede.
Valor mínimo de depósito: quantia abaixo da qual o depósito pode não ser creditado.
@exercises
? O destino mostra "USDT — rede TRC20 — endereço começando com T". Sua origem oferece ERC20 e TRC20. Qual escolher?
> TRC20, a mesma do destino. O endereço começando com T confirma.
@quiz
? Por que ERC20 e BEP20 exigem atenção especial?
- (x) Porque os endereços têm o mesmo formato (0x...), então a carteira aceita o endereço mesmo com a rede errada :: O formato não protege você.
- ( ) Porque são redes proibidas :: Não são.
- ( ) Porque não têm taxa :: Têm taxas.
= Confira a rede selecionada, não apenas o formato.
? [tf] Basta conferir os primeiros caracteres do endereço depois de colar.
- ( ) Verdadeiro :: Confira início e fim.
- (x) Falso :: Malwares podem trocar o endereço mantendo o início parecido; confira início e fim.
= Conferência dupla protege contra erros e malwares.
? O que é o TxID?
- ( ) A senha da carteira :: Nunca é compartilhada.
- (x) O identificador da transação na blockchain :: Usado para acompanhar a confirmação.
- ( ) O código 2FA :: Não tem relação.
= Com o TxID você acompanha a transação em um explorador.

@@lesson m02-l14-taxas
title: Como identificar taxas
minutes: 7
objective: Conhecer as taxas de negociação, saque, rede, spread e financiamento.
@body
## Os custos de operar
| Custo | Quando acontece |
|---|---|
| Taxa de negociação (maker/taker) | em cada ordem executada |
| Spread | diferença entre compra e venda, embutida no preço |
| Slippage | ordem a mercado executada em preço pior |
| Taxa de saque / rede | ao sacar cripto para fora |
| Funding rate | a cada período em contratos perpétuos (Módulo 03) |
| Conversão / P2P | prêmio embutido na cotação |

## Maker e taker
- **Maker**: sua ordem fica no livro e adiciona liquidez (ordem limitada). Taxa geralmente menor.
- **Taker**: sua ordem consome liquidez do livro (ordem a mercado). Taxa geralmente maior.
As taxas exatas variam por produto, nível VIP da conta e região: consulte a página oficial de taxas.

> [!exemplo] Ilustrativo: taxa taker de 0,1% na compra e 0,1% na venda. Operação de 1.000 USDT custa ~2 USDT de taxa ida e volta. Se você faz 10 operações por dia, são ~20 USDT/dia só em taxas.

## Por que isso importa
Em operações curtas, as taxas podem ser **a maior parte do resultado**. Toda estratégia precisa ser avaliada **depois dos custos**.
@summary
- Custos: taxa de negociação, spread, slippage, saque, funding e conversão.
- Maker costuma pagar menos que taker.
- Avalie resultados sempre líquidos de custos.
@glossary
Taxa maker: taxa para ordens que adicionam liquidez ao livro.
Taxa taker: taxa para ordens que consomem liquidez.
Custo ida e volta: soma das taxas de abertura e de fechamento.
@quiz
? Quem normalmente paga menos taxa de negociação?
- (x) Maker, que deixa a ordem limitada no livro :: Adiciona liquidez.
- ( ) Taker, que executa a mercado :: Taker costuma pagar mais.
- ( ) Sempre é igual :: Normalmente há diferença.
= Ordens limitadas tendem a sair mais baratas.
? [calc] Taxa de 0,1% por lado em uma operação de 2.000 USDT. Qual o custo ida e volta aproximado?
- ( ) 2 USDT :: Isso seria só um lado.
- (x) 4 USDT :: 0,1% × 2.000 × 2 lados.
- ( ) 20 USDT :: Isso seria 1% de taxa.
= 2.000 × 0,001 = 2 por lado; ida e volta = 4.

@@lesson m02-l15-historico
title: Como consultar o histórico de transações
minutes: 5
objective: Encontrar depósitos, saques, transferências e negociações no histórico.
@body
## Onde fica
Em **Ativos**, cada conta tem seu histórico. A Central de Ajuda orienta consultar o histórico ou o **registro de transações** da conta correspondente (Funding ou UTA).

## O que você encontra
- **Depósitos**: moeda, rede, valor, TxID e status (pendente, concluído).
- **Saques**: endereço, rede, taxa, TxID e status.
- **Transferências internas** entre Funding e UTA.
- **Ordens e negociações**: preço executado, quantidade, taxa paga.

## Para que serve
1. Conferir se um depósito chegou e acompanhar pelo TxID.
2. Montar o seu **diário de operações** (Módulo 07).
3. Organizar a **declaração de imposto de renda**: no Brasil, há obrigações de declaração e de apuração de ganhos com criptoativos. Exporte relatórios periodicamente e consulte as regras atuais da Receita Federal.
@summary
- Histórico fica em Ativos, por conta.
- Mostra depósitos, saques, transferências e negociações.
- Útil para conferência, diário e imposto de renda.
@glossary
Registro de transações: lista detalhada das movimentações de uma conta.
Status pendente: transação ainda aguardando confirmações ou processamento.
@quiz
? Onde conferir se um depósito foi creditado?
- (x) No histórico de depósitos da conta, em Ativos :: Mostra status e TxID.
- ( ) No livro de ofertas :: O livro mostra ordens do mercado.
- ( ) No gráfico :: O gráfico mostra preços.
= O histórico é a primeira parada para conferir movimentações.
? [tf] O histórico de operações ajuda a organizar a declaração de imposto de renda.
- (x) Verdadeiro :: Ele registra valores, datas e taxas.
- ( ) Falso :: Ele é justamente a base para isso.
= Exporte relatórios periodicamente.

@@lesson m02-l16-moedas-conceitos
title: BRL, USDT, USDC, Bitcoin, redes, depósito, saque e transferência interna
minutes: 9
objective: Diferenciar com clareza os ativos e as operações que mais confundem iniciantes.
@body
## Os ativos
| | O que é | Onde aparece |
|---|---|---|
| BRL | real brasileiro, moeda fiduciária | depósito/saque em reais, P2P, conversão |
| USDT | stablecoin da Tether atrelada ao dólar | moeda de cotação da maioria dos pares e margem de perpétuos |
| USDC | stablecoin da Circle atrelada ao dólar | pares e produtos específicos |
| BTC | Bitcoin, criptomoeda nativa | ativo para comprar, vender ou usar como garantia |

USDT e USDC **não são a mesma coisa**: são de emissores diferentes, com reservas diferentes. 1 USDT ≈ 1 USDC ≈ 1 dólar na maior parte do tempo, mas não é garantido.

## As operações
| Operação | De onde → para onde | Passa pela blockchain? | Taxa de rede? |
|---|---|---|---|
| Depósito | outra carteira → sua conta | sim | sim (paga na origem) |
| Saque | sua conta → outra carteira | sim | sim |
| Transferência interna (entre contas Bybit) | sua conta → outra conta Bybit | não | não |
| Transferência entre Funding e UTA | dentro da sua própria conta | não | não |
| Conversão | um ativo → outro, na corretora | não | não (há spread) |

## Redes
A rede é o "caminho" de um depósito ou saque. Depósito e saque **sempre** pedem rede; transferências internas **nunca** pedem.

> [!dica] Se a tela pediu **rede**, você está mexendo com blockchain: confira tudo duas vezes. Se não pediu, é uma movimentação interna.
@summary
- BRL é fiduciário; USDT e USDC são stablecoins diferentes; BTC é cripto nativa.
- Depósito e saque passam pela blockchain e pedem rede.
- Transferências internas e conversões não passam pela blockchain.
@glossary
Moeda fiduciária: moeda emitida por um governo (real, dólar).
Conversão: troca de um ativo por outro dentro da corretora.
@quiz
? Qual destas operações NÃO passa pela blockchain?
- ( ) Saque para uma carteira externa :: Saque usa a rede.
- (x) Transferência entre Funding e UTA :: É uma movimentação interna.
- ( ) Depósito vindo de outra corretora :: Depósito usa a rede.
= Movimentações internas não pedem rede nem pagam taxa de rede.
? [tf] USDT e USDC são a mesma moeda com nomes diferentes.
- ( ) Verdadeiro :: São de emissores diferentes.
- (x) Falso :: Tether emite o USDT; Circle emite o USDC.
= Ambos buscam paridade com o dólar, com riscos próprios.

@@lesson m02-l17-carteira-trading
title: Como transferir fundos para a carteira de trading
minutes: 8
objective: Transferir saldo entre a Conta de Financiamento e a Conta de Trading Unificada.
@intro
É o passo que mais gera dúvida depois do primeiro depósito: o dinheiro chegou, mas não aparece para negociar.
@body
## Conceitos
- **Carteira de funding (Conta de Financiamento)**: recebe depósitos e envia saques.
- **Carteira de trading (Conta de Trading Unificada, UTA)**: é de onde sai o saldo para as ordens. A UTA reúne Spot e, onde permitido, derivativos.
- **Conta Spot / conta de derivativos**: na UTA, o mesmo saldo serve aos mercados disponíveis para você. Em contas mais antigas ou em outras corretoras, podem ser carteiras separadas.
- **Transferência interna**: mover saldo entre essas contas. Não usa rede, não tem taxa de rede e é imediata.

## Passo a passo (resumo do guia oficial "How to Transfer Assets on Bybit")
::fig bybit-transfer

1. Toque em **Ativos** (no app, canto inferior direito).
2. Toque em **Transferir** na página de Ativos — ou entre na moeda desejada e toque em **Transferir**.
3. Escolha **De: Conta de Financiamento** → **Para: Conta de Trading Unificada** (a seta dupla inverte as contas).
4. Escolha a moeda (ex.: USDT) e a quantidade.
5. Confirme.

O guia oficial também descreve a **transferência em lote** (várias moedas de uma vez) e onde ver o **histórico de transferências**.

## Quando a transferência é recusada
A Central de Ajuda lista motivos como: bônus não podem ser transferidos; fundos usados como garantia em outras contas; fundos depositados ainda em revisão de risco.

> [!atencao] Mover saldo para a carteira de trading **não é** o mesmo que estar pronto para operar. Antes da primeira ordem real, complete os Módulos 03 e 07 e pratique no Trading Lab.
@summary
- Funding recebe e envia; UTA negocia.
- Ativos → Transferir → Funding para UTA → moeda → quantidade → confirmar.
- Interna, imediata e sem taxa de rede.
@glossary
Carteira de trading: conta cujo saldo é usado nas ordens (na Bybit, a UTA).
Transferência em lote: transferência de várias moedas de uma só vez.
@videos
- How to Transfer Assets on Bybit | Bybit — Central de Ajuda | https://www.bybit.com/en/help-center/article/How-to-Transfer-Assets-on-Bybit | Guia oficial com o passo a passo atualizado (web e app). | | 2026-11-29
@quiz
? Para usar USDT depositado em uma ordem, você deve:
- (x) Transferir da Conta de Financiamento para a Conta de Trading Unificada :: O saldo de negociação fica na UTA.
- ( ) Sacar para uma carteira externa e depositar de novo :: Desnecessário e caro.
- ( ) Converter em BRL :: Não é necessário.
= Funding → UTA é uma transferência interna imediata.
? [tf] A transferência entre Funding e UTA paga taxa de rede.
- ( ) Verdadeiro :: Não passa pela blockchain.
- (x) Falso :: É interna e sem taxa de rede.
= Só depósitos e saques externos usam a rede.

@@exam
? Por que residentes no Brasil não conseguem negociar contratos perpétuos na Bybit desde 2026?
- (x) Porque foram migrados para a entidade local, que só oferece produtos permitidos pela regulação brasileira :: Derivativos ficaram restritos para residentes.
- ( ) Porque a Bybit encerrou todos os perpétuos no mundo :: Eles continuam existindo em outras regiões.
- ( ) Porque falta saldo na UTA :: A restrição é regulatória, não de saldo.
= A disponibilidade de produtos depende da residência do usuário.
? Qual é a atitude correta para quem mora no Brasil e quer operar futuros?
- ( ) Trocar o país de residência no cadastro :: Viola os termos e pode bloquear a conta.
- ( ) Usar VPN :: Viola os termos e as regras locais.
- (x) Estudar e praticar em simulação e só operar produtos e corretoras em que esteja legalmente habilitado :: É o caminho que respeita as regras.
= A TRADEON não ensina a contornar restrições de região.
? Onde entram os depósitos de cripto na Bybit?
- (x) Conta de Financiamento (Funding) :: Depois você pode transferir para a UTA.
- ( ) Diretamente em uma posição aberta :: Depósito não abre posição.
- ( ) Em uma subconta automaticamente :: Entram na Funding da conta principal.
= Funding recebe depósitos e envia saques.
? O endereço de destino mostra "rede BEP20". Sua origem está selecionada em ERC20 e aceita o endereço 0x. O que fazer?
- ( ) Enviar mesmo assim, o formato é igual :: Formato igual não significa rede igual.
- (x) Trocar a rede de origem para BEP20 antes de enviar :: A rede precisa ser a mesma.
- ( ) Escolher a rede mais barata :: A rede precisa ser compatível, não barata.
= Mesma rede dos dois lados, sempre.
? Qual recurso faz aparecer um código pessoal nos e-mails verdadeiros da corretora?
- ( ) Senha de fundos :: Ela protege movimentações.
- (x) Código antiphishing :: Ajuda a identificar e-mails falsos.
- ( ) Passkey :: É um método de login.
= E-mail sem o seu código antiphishing não é da corretora.
? [tf] A transferência interna entre duas contas Bybit é instantânea e sem taxa de saque.
- (x) Verdadeiro :: Ela não passa pela blockchain.
- ( ) Falso :: É exatamente o que o guia oficial descreve.
= Interna = mesma corretora, sem rede.
? O que é preciso guardar com cuidado ao ativar o Google Authenticator?
- (x) A Frase-Chave de Recuperação (RKP) :: Permite vincular o 2FA em um novo aparelho.
- ( ) O TxID :: É de transações, não do 2FA.
- ( ) O código de indicação :: Não tem relação com segurança.
= Sem a RKP, trocar de celular pode bloquear seu acesso.
? Qual destes é um motivo comum de recusa do KYC?
- ( ) Foto nítida do documento :: Isso é o esperado.
- (x) Documento vencido ou comprovante de endereço antigo :: A Central de Ajuda cita esses casos.
- ( ) Usar o próprio nome :: É o correto.
= Documentos válidos e recentes evitam recusa.
? Para que serve o memo/tag em alguns depósitos?
- (x) Identificar a sua conta dentro de um endereço compartilhado da corretora :: Sem ele, o depósito pode não ser creditado.
- ( ) Pagar menos taxa :: Não muda a taxa.
- ( ) Escolher a rede :: A rede é escolhida à parte.
= Moeda que pede memo sem memo é depósito em risco.
? Qual custo existe em perpétuos e não existe no Spot?
- ( ) Taxa de negociação :: Existe nos dois.
- (x) Funding rate :: É exclusiva de contratos perpétuos.
- ( ) Spread :: Existe nos dois.
= Funding é paga ou recebida periodicamente em perpétuos.
? Depois da migração de 24/09/2026, o que mudou nos depósitos?
- (x) Os endereços de depósito mudaram; endereços antigos podem levar à perda de fundos :: O comunicado oficial alerta para isso.
- ( ) Depósitos deixaram de existir :: Continuam existindo.
- ( ) Passou a ser obrigatório usar ERC20 :: Não há essa regra.
= Gere sempre um endereço novo na tela de depósito.
? Qual é a melhor prática antes do primeiro envio para um endereço novo?
- ( ) Enviar todo o saldo para economizar taxa :: Risco alto demais.
- (x) Enviar um valor pequeno de teste e conferir se chegou :: Evita perda definitiva.
- ( ) Pedir para o suporte enviar por você :: O suporte não faz isso.
= Teste pequeno é o seguro mais barato que existe.
