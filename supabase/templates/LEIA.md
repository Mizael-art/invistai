# E-mails do TRADEON
Modelos que ficam no painel do Supabase (Authentication → Emails). Mudou aqui, cole lá.

| Modelo no Supabase | Assunto | Arquivo |
|---|---|---|
| Confirm signup | Confirme seu e-mail no Tradeon | `confirmar-email.html` |
| Reset password | Crie uma nova senha no Tradeon | `esqueci-a-senha.html` |

URL Configuration → Site URL: `https://tradeonaiapp.com.br`; Redirect URLs: `https://tradeonaiapp.com.br/**` e `https://tradeon-coral.vercel.app/**` (endereço antigo, continua valendo).
SMTP: Brevo, `smtp-relay.brevo.com`, porta 587, remetente `contato@tradeonaiapp.com.br` (só envia), nome `Equipe Tradeon`. A chave é criada e colada só pelo dono; nunca vai para o código.

## Boas-vindas ao plano (Pro e Max)
Texto em `lib/emailPlano.ts`. O app envia sozinho quando a Stripe confirma a primeira compra, pela API do Brevo. Precisa de `BREVO_API_KEY` na Vercel (chave de API do Brevo, criada e colada só pelo dono); sem ela, o plano é liberado normalmente e o e-mail não sai.

## Resposta automática do contato (Gmail → Configurações → Resposta automática)
Assunto: Recebemos sua mensagem

Olá! Recebemos sua mensagem e vamos responder por aqui assim que possível.
Para adiantar, conte o que aconteceu, em qual tela, e mande um print se puder.
Por segurança, nunca envie senha, código de verificação ou chave da corretora.
Equipe Tradeon
