import { PLANS } from "@/lib/plans";

/** E-mail de boas-vindas de quem assinou o Pro ou o Max. Só cita o que o app entrega hoje; nada do usuário entra no HTML. */
type Paid = "pro" | "max";
const SITE = "https://tradeonaiapp.com.br", SUPORTE = "tradeonaiapp@gmail.com";
const T: Record<Paid, { intro: string; itens: [string, string][]; passo: string; botao: string; href: string }> = {
  pro: {
    intro: "O Pro abre a parte do app em que você analisa com a IA, cria robôs e opera na sua própria corretora.",
    itens: [
      ["400 créditos de IA por dia", "Até 1.600 por semana, para perguntar à TRADEON AI e pedir análises no gráfico."],
      ["Oportunidades", "A IA procura trades e mostra entrada, stop e alvo."],
      ["Sua Bybit ou Binance conectada", "Envie ordens com stop e alvo sem sair do app."],
      ["Robôs do seu jeito", "Crie o seu ou deixe a IA montar, e use na demo ou na conta real."],
      ["Histórico das Calls VIP", "Veja o que já foi enviado e como terminou."],
    ],
    passo: "Uma boa forma de começar: peça à IA para montar um robô e deixe rodando na conta demo. Assim você vê como ele funciona sem arriscar dinheiro.",
    botao: "Criar meu primeiro robô", href: `${SITE}/robos`,
  },
  max: {
    intro: "O Max é o plano completo: tudo do Pro, mais as Calls VIP ao vivo e a parte automática.",
    itens: [
      ["Calls VIP ao vivo", "Cada call chega com entrada, stop e alvo."],
      ["Calls VIP automáticas", "O app copia as calls por você, na demo ou na conta real, só se você ligar."],
      ["Bot, Claude e IA 24h na sua demo", "Os três operam na sua conta demo, com aviso de cada trade da IA 24h."],
      ["800 créditos de IA por dia", "Até 4.000 por semana, para perguntas e análises no gráfico."],
      ["Tudo do Pro", "Oportunidades, corretora conectada e robôs na demo ou na conta real."],
    ],
    passo: "Uma boa forma de começar: ligue as Calls VIP automáticas na conta demo. Assim você acompanha como elas funcionam antes de pensar na conta real.",
    botao: "Ver as Calls VIP", href: `${SITE}/calls`,
  },
};
/** `cortesia`: plano dado pela equipe, sem pagamento. O texto não fala em pagamento nem em reembolso. */
export function emailPlano(plan: Paid, cortesia = false): { subject: string; html: string; text: string } {
  const t = T[plan], nome = PLANS[plan].name;
  const subject = `Seu plano ${nome} está ativo`, abre = cortesia ? `Estamos muito felizes em ter você com a gente desde o começo. Obrigado por confiar no Tradeon. Seu plano ${nome} é um presente da equipe: já está ativo e você não paga nada por ele.` : "Estamos muito felizes com a sua chegada. Obrigado por confiar no Tradeon. Seu pagamento foi confirmado e o plano já está ativo.";
  const p = (s: string, st = "margin:0 0 16px;font-size:16px;line-height:1.6;color:#33423c;") => `<p style="${st}">${s}</p>`;
  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#eef3f0;">
<div style="display:none;max-height:0;overflow:hidden;">${cortesia ? "Um presente da equipe. " : "Obrigado por assinar. "}Veja o que já está liberado para você.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f0;"><tr><td align="center" style="padding:32px 14px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:22px;overflow:hidden;font-family:Inter,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
<tr><td style="background:#030605;font-size:30px;font-weight:800;color:#ffffff;text-align:center;"><img src="${SITE}/email/banner.png" width="560" alt="TradeonAI" style="display:block;width:100%;max-width:560px;height:auto;border:0;"></td></tr>
<tr><td style="padding:34px 34px 8px;">
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.25;color:#0c1512;">Que bom ter você no ${nome}!</h1>
${p(abre)}
${p(t.intro)}
<h2 style="margin:26px 0 6px;font-size:18px;line-height:1.35;color:#0c1512;">O que já está liberado</h2>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${t.itens.map(([a, b]) => `<tr><td style="padding:13px 0;border-bottom:1px solid #e6eeea;font-size:15px;line-height:1.55;color:#53625c;"><b style="font-size:16px;color:#0c1512;">${a}</b><br>${b}</td></tr>`).join("\n")}
</table>
${p(t.passo, "margin:24px 0 0;font-size:16px;line-height:1.6;color:#33423c;")}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 0;"><tr><td style="border-radius:16px;background:#01EF95;"><a href="${t.href}" style="display:inline-block;padding:17px 36px;font-size:16px;font-weight:700;color:#02150d;text-decoration:none;">${t.botao}</a></td></tr></table>
${cortesia ? "" : p(`Mudou de ideia? Você tem 7 dias para desistir e receber todo o dinheiro de volta. Para trocar de plano, cancelar ou ver as faturas, abra <a href="${SITE}/assinatura" style="color:#007a4b;">Assinatura</a>.`, "margin:26px 0 0;font-size:14px;line-height:1.6;color:#53625c;")}
${p('Um abraço,<br><b style="color:#0c1512;">Equipe Tradeon</b>', "margin:26px 0 0;font-size:16px;line-height:1.6;color:#33423c;")}
</td></tr>
<tr><td style="padding:22px 34px 30px;"><p style="margin:0;padding-top:18px;border-top:1px solid #dce5e1;font-size:13px;line-height:1.6;color:#53625c;">Operar envolve risco de perder dinheiro, e o Tradeon não garante lucro. Nunca pedimos sua senha, código ou chave da corretora por e-mail.<br>Dúvidas? Fale com a gente: <a href="mailto:${SUPORTE}" style="color:#007a4b;">${SUPORTE}</a></p></td></tr>
</table></td></tr></table></body></html>`;
  const text = [`Que bom ter você no ${nome}!`, abre, t.intro,
    `O que já está liberado:\n${t.itens.map(([a, b]) => `- ${a}: ${b}`).join("\n")}`, t.passo, `${t.botao}: ${t.href}`,
    ...(cortesia ? [] : [`Você tem 7 dias para desistir e receber todo o dinheiro de volta. Trocar de plano, cancelar ou ver faturas: ${SITE}/assinatura`]), "Operar envolve risco de perder dinheiro, e o Tradeon não garante lucro.", `Dúvidas? ${SUPORTE}`, "Um abraço,\nEquipe Tradeon"].join("\n\n");
  return { subject, html, text };
}

/** Envia pelo Brevo (API). Sem BREVO_API_KEY não faz nada. Nunca lança: e-mail que falha não pode atrapalhar a liberação do plano. */
export async function enviarBoasVindasPlano(plan: Paid, email: string, cortesia = false): Promise<boolean> {
  const key = process.env.BREVO_API_KEY; if (!key || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
  const m = emailPlano(plan, cortesia);
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", cache: "no-store", signal: AbortSignal.timeout(6_000), headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { name: "Equipe Tradeon", email: "contato@tradeonaiapp.com.br" }, replyTo: { email: SUPORTE }, to: [{ email }], subject: m.subject, htmlContent: m.html, textContent: m.text }) });
    if (!r.ok) console.warn("[email] boas-vindas do plano não enviado", r.status);
    return r.ok;
  } catch { console.warn("[email] boas-vindas do plano não enviado: rede"); return false; }
}
