# TRADEON para PC

Programa de Windows que abre o TRADEON com um visual e recursos que o site não tem. A conta, o plano, a corretora e os dados são os mesmos do site.

## Como funciona
- `desktop/` é o programa (Electron): janelas, bandeja, atualização, avisos e registro (`tradeon.log`). A interface vem do servidor, por isso precisa de internet.
- O servidor reconhece o programa pelo navegador `TradeonPC/x.y.z` (`lib/pc.ts`) e troca a casca do site por `features/pc/PcShell`. No site, `/grafico`, `/lab`, `/scanner`, `/inteligencia`, `/fluxo`, `/risco`, `/diario` e `/alertas` mostram o convite para baixar. Isso é apresentação, não segurança: as permissões continuam nas APIs.
- Para testar no navegador, só em desenvolvimento: cookie `iv_pc=1`.

## Telas
| Tela | O que faz |
|---|---|
| Gráficos | 1 a 8 gráficos, 17 tipos, 1s a 1M, indicadores sem limite, 52 ferramentas de desenho, Fibonacci com níveis e cores próprios, temas, replay, alertas, IA que marca o gráfico |
| Criador | estratégia por regras, por texto (IA) ou por script; backtest, validação fora da amostra, walk-forward, Monte Carlo, otimizador, buscador de estratégias, comparação e acompanhamento |
| Scanner | estratégia, confluência, raio X, filtro de mercado e anomalias nas moedas da Bybit |
| Mercado, Order flow | visão geral, correlação, preço em 3 corretoras, livro, negócios, derivativos |
| Risco, Diário, Alertas | tamanho de posição, resultado registrado, avisos de preço e de estratégia no celular |

## Dados
Bybit (velas, livro, negócios, funding, posições), Binance e OKX (só comparação de preço), CoinGecko (mercado geral). Nada é inventado: sem resposta da fonte, a tela diz que não há dado.

## Regras que o código segue
- Um motor só (`lib/chart/strategy.ts` e `lib/lab/`) para gráfico, scanner, backtest, script, IA, alertas e acompanhamento. Só velas fechadas; tempo maior também.
- O backtest desconta taxa, derrapagem e funding configurados. Resultado passado não garante o futuro.
- A IA só devolve ações de uma lista fechada, conferidas no servidor. Não envia ordem.
- Estratégias do laboratório não operam sozinhas em conta nenhuma.

## TRADEON Script
Parte do Pine Script v5/v6, lida por um interpretador próprio, sem virar JavaScript. **Não é compatível por completo.** A lista do que funciona e do que falta aparece no editor (`SCRIPT_HELP` e `SCRIPT_LIMITS` em `lib/lab/script.ts`).

## Alertas de estratégia
Ficam no servidor (`services/strategyAlerts.ts`), conferidos pelo ciclo que já existe (`/api/tradebots/tick`), e avisam no app, no Windows e no celular. Precisam da migração `20260101000063_pc_terminal.sql`.

## Limites conhecidos
- Sem on-chain, baleias, desbloqueio de tokens, calendário econômico nem mapa de liquidações: exigem fornecedor de dados.
- Footprint e delta contam desde que a tela foi aberta; não há histórico.
- Desenhos ficam no aparelho; estratégias, scripts e diário vão para a conta.
- Alerta em linha inclinada usa o preço da linha no momento em que foi criado. O acompanhamento precisa do programa aberto.
- O instalador não tem assinatura digital: o Windows mostra "editor desconhecido".

## Gerar e publicar
1. `cd desktop`, `npm ci`, `node --test`, `npm run dist` → `desktop/dist/TRADEON-Setup.exe`.
2. Ordem de publicação: migração 63, depois `main` (site), depois a marca `desktop-v1.1.0`, que faz o GitHub gerar o instalador e o `latest.yml` da atualização automática.
3. O instalador é um assistente: boas-vindas, termos (`desktop/build/license.txt`, gerado por `node termos.mjs` a partir de `/termos`), pasta, atalho e conclusão. Instala só para a pessoa, sem pedir administrador.
4. A versão fica em `desktop/package.json` e em `lib/desktop.ts` (`PC_VERSION`); as duas têm de ser iguais.
