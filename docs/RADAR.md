# TRADEON Radar — app de desktop VIP (PRO/MAX)

App para Windows que os assinantes **PRO e MAX** baixam pela TRADEON: varredura do mercado de futuros em 2 estágios,
gráfico profissional em tempo real com replay, conta demo e estratégias validadas por walk-forward.
O código do app de desktop **não fica neste repositório** (que é público); aqui ficam só a página, a API de login/licença
e o controle de download.

## Como a liberação funciona
| Camada | O que garante |
|---|---|
| `lib/plans.ts` → recurso `radar` | PRO e MAX liberados; FREE não |
| `/vip/radar` | visitante → login; FREE → Paywall; PRO/MAX → botão de download (versão, tamanho, SHA-256) |
| `GET /api/radar/download` | `gate("radar")` + URL assinada de **2 min** no bucket **privado** `apps` |
| Storage (migração 18) | política `apps_read_vip`: só `my_plan() in ('pro','max')` lê o arquivo — mesmo que alguém chame a API do Storage direto |
| `POST /api/radar/session` | login do app de desktop (e-mail/senha da TRADEON), devolve tokens + plano do banco |
| `POST /api/radar/refresh` | o app revalida a cada 6 h; assinatura cancelada → bloqueia; sem internet funciona até 72 h |

O app guarda só o refresh token, cifrado com o DPAPI do Windows (atrelado ao usuário do Windows). A senha nunca é salva.
Nada usa `service_role`.

## Publicar uma versão
1. No projeto do TRADEON Radar (no PC): `GERAR_EXE.bat` e depois `PREPARAR_PUBLICACAO.bat`. Ele cria `publicar\TRADEON-Radar-X.Y.Z-windows.zip`
   **sem** dados pessoais e mostra o tamanho, o SHA-256 e o SQL pronto.
2. Supabase → Storage → bucket `apps` (criado pela migração 18) → pasta `radar/` → envie o .zip.
3. Supabase → SQL Editor:
   ```sql
   insert into public.app_releases (version, storage_path, size_bytes, sha256, notes, published)
   values ('1.0.0', 'radar/TRADEON-Radar-1.0.0-windows.zip', <bytes>, '<sha256>', 'Primeira versão', true);
   ```
   (Logado como administrador pelo app, também dá para usar `select public.admin_publish_release(...)`.)
4. A página `/vip/radar` passa a mostrar a nova versão, e o app avisa "Nova versão" para quem estiver com uma anterior.

## Banco (migração 18)
- `app_releases` — versões (só publicadas são visíveis; escrita só por admin/SQL).
- `app_downloads` — registro de downloads (cada usuário só os próprios; FREE não insere).
- bucket `apps` privado + política de leitura PRO/MAX.
Testado no PGlite (`tests/unit/db-migrations.test.ts`, bloco "TRADEON Radar").

## Recursos da conta dentro do app
O app de desktop usa o mesmo visual do site (tokens de `app/globals.css`, Inter, tema escuro/claro, PT/EN) e mostra Calls VIP, Achador de calls, TRADEON AI, Notícias, Favoritos, Notificações e Conta.
- **Sessão**: o app envia `Authorization: Bearer <access_token>` (obtido em `/api/radar/session` e `/api/radar/refresh`). `lib/supabase/server.ts` aceita esse token além dos cookies, e o RLS continua valendo, como no navegador.
- **Leitura**: `GET /api/desk/{me|calls|calls/:id|finder|news|notifications|favorites|conversations}` devolve JSON com as mesmas regras de plano das páginas (403 `plan_required` para quem não tem o recurso).
- **Escrita**: usa as rotas que já existem (`/api/ai/chat`, `/api/favorites`, `/api/notifications/read`). Requisições sem cabeçalho `Origin` passam pelo `sameOrigin`, como as chamadas servidor a servidor.
- O proxy local do app só encaminha uma lista fixa dessas rotas.
