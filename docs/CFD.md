# CFD/Forex

Aba `/cfd` (site, celular e app de PC) para operar Nasdaq, ouro, EURUSD e S&P 500 na **conta demo**. O saldo é o mesmo da cripto. Não existe ligação com corretora: a escolha (Tradovate, FP Markets ou Exness) só define as taxas, o spread e os juros por noite cobrados na demo.

## Contas demo
Free 1, Pro 3, Max e admin 5. O limite está em `DEMO_MAX` (`lib/plans.ts`) e é conferido no banco (`demo_add`, migração 64). A primeira continua em `demo_accounts`; as outras ficam em `demo_extra`, com o id da conexão como chave. Quem baixa de plano fica com as mais antigas; as demais ficam guardadas.

## Arquivos
| Onde | O quê |
|---|---|
| `lib/cfd/markets.ts` | Mercados: fonte do preço, casas, ponto ou pip, slippage e nomes que a IA reconhece |
| `lib/cfd/brokers/*.ts` | Taxas de cada corretora por mercado, com situação, fonte e data |
| `lib/cfd/engine.ts` | Cálculo: custos, margem, abrir, mover, fechar, noites |
| `lib/cfd/shared.ts`, `lib/demo/engine.ts` | Ponte com a conta demo (`DState.cfd`) |
| `app/api/cfd` | Única porta para operar; só demo |
| `features/cfd/` | Tela. O gráfico é o `ProChart` com a opção `cfd` |

## Regras do cálculo
- Compra no `ask`, vende no `bid`. Líquido = bruto − spread − slippage − comissão − taxas − noites. Nada conta duas vezes; os testes conferem.
- Uma posição por mercado: comprar de novo soma (preço médio, um stop, um alvo); a ordem contrária reduz, fecha ou vira.
- Margem e risco são travas separadas. O stop é obrigatório para abrir e pode ser retirado depois, no ✕ dele.
- Cada conta mostra só as próprias operações, ordens e robôs. Na conta real a aba mostra só o gráfico.
- Custo desconhecido deixa o cálculo incompleto e nunca fica verde.
- A noite vira às 17h de Nova York. O agendador executa stop e alvo com o app fechado, uma vez por minuto.

## Preço
Referência pela Bybit: QQQ × 41,1 (Nasdaq), SPY × 10,02 (S&P), XAUUSDT e EURUSDUSDT. Fatores de 31/12/2026: conferir de tempos em tempos. Não é a cotação da corretora, e a Bybit negocia fora do horário do mercado original. Em 15s e 30s só aparecem os negócios recentes.

## IA
O chat lê os quatro mercados (classe `cfd`, `lib/engine/providers.ts`). Claude, Bot TRADEON, IA 24h, robôs e oportunidades não cobrem.

## Falta confirmar
Spread, contrato e juros do S&P na Exness; volume mínimo e margens da FP Markets no Brasil; spread médio dos futuros; se as três aceitam morador do Brasil.
