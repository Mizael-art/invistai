/** Ilustrações ESQUEMÁTICAS da Academy (SVG próprio). Não são capturas de tela reais de nenhuma corretora:
 *  mostram a lógica das telas, com numeração de etapas, setas e destaques. Sempre confira a tela atual na Central de Ajuda oficial. */
type Tone = "g" | "r" | "a" | "m" | "w";
const C: Record<Tone, string> = { g: "var(--g-tx)", r: "var(--rd)", a: "var(--am)", m: "var(--pu)", w: "var(--mt)" };

function Num({ x, y, n, tone = "g" }: { x: number; y: number; n: number | string; tone?: Tone }) {
  return <g><circle cx={x} cy={y} r={11} fill={tone === "g" ? "var(--g)" : C[tone]} /><text x={x} y={y + 4} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="var(--on)">{n}</text></g>;
}
function Box({ x, y, w, h, title, lines = [], tone = "w", num, hl }: { x: number; y: number; w: number; h: number; title?: string; lines?: string[]; tone?: Tone; num?: number | string; hl?: boolean }) {
  return <g>
    <rect x={x} y={y} width={w} height={h} rx={10} fill="var(--sf2)" stroke={hl ? C.g : "var(--bd2)"} strokeWidth={hl ? 2 : 1} />
    {title && <text x={x + 12} y={y + 21} fontSize={12.5} fontWeight={700} fill={tone === "w" ? "var(--tx)" : C[tone]}>{title}</text>}
    {lines.map((l, i) => <text key={i} x={x + 12} y={y + (title ? 40 : 22) + i * 17} fontSize={11.5} fill="var(--mt)">{l}</text>)}
    {num !== undefined && <Num x={x + w - 4} y={y + 4} n={num} />}
  </g>;
}
function Arrow({ x1, y1, x2, y2, label, tone = "w" }: { x1: number; y1: number; x2: number; y2: number; label?: string; tone?: Tone }) {
  return <g><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C[tone]} strokeWidth={1.8} markerEnd="url(#fa)" />{label && <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} textAnchor="middle" fontSize={11} fontWeight={600} fill={C[tone]}>{label}</text>}</g>;
}
function Frame({ w, h, title, children }: { w: number; h: number; title: string; children: React.ReactNode }) {
  return <svg viewBox={`0 0 ${w} ${h}`} className="ac-schema" role="img" aria-label={title}>
    <defs><marker id="fa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--mt)" /></marker></defs>
    <rect x={1} y={1} width={w - 2} height={h - 2} rx={14} fill="var(--sf)" stroke="var(--bd2)" />
    <rect x={1} y={1} width={w - 2} height={30} rx={14} fill="var(--sf2)" />
    {[0, 1, 2].map((i) => <circle key={i} cx={20 + i * 16} cy={16} r={4.5} fill="var(--bd2)" />)}
    <text x={w / 2} y={20} textAnchor="middle" fontSize={11} fill="var(--mt)">{title}</text>
    <text x={w - 14} y={20} textAnchor="end" fontSize={10} fontWeight={700} fill="var(--pu)">ILUSTRAÇÃO ESQUEMÁTICA</text>
    {children}
  </svg>;
}
function Flow({ title, steps, w = 760 }: { title: string; steps: { t: string; d: string; tone?: Tone }[]; w?: number }) {
  const per = Math.min(steps.length, 3); const bw = (w - 40 - (per - 1) * 28) / per; const rows = Math.ceil(steps.length / per); const h = 50 + rows * 104;
  return <Frame w={w} h={h} title={title}>
    {steps.map((s, i) => { const r = Math.floor(i / per), col = i % per; const x = 20 + col * (bw + 28), y = 46 + r * 104;
      return <g key={i}><Box x={x} y={y} w={bw} h={84} title={s.t} lines={wrap(s.d, Math.floor(bw / 6.6))} tone={s.tone ?? "w"} num={i + 1} />
        {col < per - 1 && i < steps.length - 1 && <Arrow x1={x + bw + 3} y1={y + 42} x2={x + bw + 25} y2={y + 42} />}</g>; })}
  </Frame>;
}
function wrap(s: string, n: number): string[] {
  const out: string[] = []; let cur = "";
  for (const w of s.split(" ")) { if ((cur + " " + w).trim().length > n) { out.push(cur.trim()); cur = w; } else cur += " " + w; }
  if (cur.trim()) out.push(cur.trim()); return out.slice(0, 3);
}

const FIGS: Record<string, { title: string; caption: string; render: () => React.ReactNode }> = {
  "candle-anatomy": { title: "Anatomia do candle", caption: "Corpo entre abertura e fechamento; pavios até a máxima e a mínima.", render: () => (
    <Frame w={760} h={300} title="Anatomia de um candle">
      {[{ x: 230, up: true }, { x: 500, up: false }].map(({ x, up }) => { const col = up ? C.g : C.r; const o = up ? 200 : 110, cl = up ? 110 : 200;
        return <g key={x}><line x1={x} x2={x} y1={60} y2={260} stroke={col} strokeWidth={3} /><rect x={x - 34} y={110} width={68} height={90} rx={4} fill={col} />
          <text x={x + 56} y={64} fontSize={12} fill="var(--tx)">Máxima</text><line x1={x + 6} x2={x + 52} y1={60} y2={60} stroke="var(--mt)" strokeDasharray="3 3" />
          <text x={x + 56} y={264} fontSize={12} fill="var(--tx)">Mínima</text><line x1={x + 6} x2={x + 52} y1={260} y2={260} stroke="var(--mt)" strokeDasharray="3 3" />
          <text x={x + 56} y={cl + 4} fontSize={12} fill="var(--tx)">Fechamento</text><line x1={x + 36} x2={x + 52} y1={cl} y2={cl} stroke="var(--mt)" />
          <text x={x + 56} y={o + 4} fontSize={12} fill="var(--tx)">Abertura</text><line x1={x + 36} x2={x + 52} y1={o} y2={o} stroke="var(--mt)" />
          <text x={x - 48} y={86} textAnchor="end" fontSize={11.5} fill="var(--mt)">pavio superior</text><text x={x - 48} y={160} textAnchor="end" fontSize={11.5} fill="var(--mt)">corpo</text><text x={x - 48} y={234} textAnchor="end" fontSize={11.5} fill="var(--mt)">pavio inferior</text>
          <text x={x} y={288} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={col}>{up ? "Candle de alta" : "Candle de baixa"}</text></g>; })}
    </Frame>) },
  "phishing-check": { title: "Como chegar ao site oficial", caption: "Quatro hábitos que evitam a maioria dos golpes.", render: () => <Flow title="Acesso seguro" steps={[
    { t: "Digite o endereço", d: "bybit.com nos favoritos ou app da loja oficial" }, { t: "Confira o domínio", d: "Endereço completo e cadeado antes da senha" },
    { t: "Código antiphishing", d: "Aparece em todos os e-mails verdadeiros" }, { t: "Authenticity Check", d: "Ferramenta oficial para conferir canais e sites" },
    { t: "Nunca informe", d: "Senha, código 2FA ou frase de recuperação", tone: "r" }, { t: "Sem acesso remoto", d: "Ninguém do suporte pede para instalar programas", tone: "r" }]} /> },
  "bybit-signup": { title: "Cadastro (resumo do guia oficial)", caption: "Etapas descritas no guia oficial. A tela real pode variar.", render: () => <Flow title="Criar conta" steps={[
    { t: "Criar conta", d: "No site oficial ou no app oficial" }, { t: "E-mail ou celular", d: "Ou Google, Apple ou Telegram, segundo o guia" },
    { t: "País de residência", d: "Informe o real: ele define regras e produtos", tone: "a" }, { t: "Senha forte", d: "Longa, única, não reutilizada" },
    { t: "Código de verificação", d: "Enviado por e-mail ou SMS" }, { t: "Verificar identidade", d: "KYC obrigatório para usar os produtos" }]} /> },
  "bybit-kyc": { title: "Verificação de identidade (resumo)", caption: "Níveis Padrão, Avançado e Pro, conforme a Central de Ajuda.", render: () => <Flow title="KYC" steps={[
    { t: "Perfil → Conta", d: "Abra Verificação de identidade" }, { t: "Documento", d: "País emissor e tipo (RG/CNH para residentes)" },
    { t: "Fotos nítidas", d: "Frente e verso, sem reflexo, dentro da validade" }, { t: "Reconhecimento facial", d: "Completa o nível Padrão" },
    { t: "Comprovante de endereço", d: "Nível Avançado; no máximo 3 meses" }, { t: "Resultado", d: "Chega por e-mail; motivo de recusa na página" }]} /> },
  "bybit-2fa": { title: "Ativar o Google Authenticator", caption: "Resumo do guia oficial de 2FA.", render: () => <Flow title="2FA" steps={[
    { t: "Página de Segurança", d: "Google Two Factor Authentication → Configurações" }, { t: "Instale o app", d: "Google Authenticator da loja oficial" },
    { t: "Leia o QR", d: "No app: + → Ler código QR" }, { t: "Guarde a RKP", d: "Frase de recuperação offline, em local seguro", tone: "a" },
    { t: "Digite o código", d: "6 dígitos que mudam a cada 30 s" }, { t: "Sincronização", d: "Recomendado desativar a sincronização do app" }]} /> },
  "security-layers": { title: "Camadas de segurança", caption: "Cada camada é independente: quanto mais, mais difícil roubar a conta.", render: () => (
    <Frame w={760} h={290} title="Segurança da conta">
      {["Google 2FA", "Senha de fundos", "Passkey", "Código antiphishing", "Dispositivos confiáveis", "Bloqueio p/ endereço novo"].map((t, i) => (
        <g key={t}><rect x={40 + i * 20} y={50 + i * 18} width={680 - i * 40} height={220 - i * 36} rx={14} fill="none" stroke={i % 2 ? "var(--bd2)" : C.g} strokeOpacity={0.6} />
          <text x={56 + i * 20} y={68 + i * 18} fontSize={12} fontWeight={600} fill="var(--tx)">{i + 1}. {t}</text></g>))}
      <text x={380} y={250} textAnchor="middle" fontSize={13} fontWeight={700} fill={C.g}>Seus fundos</text>
    </Frame>) },
  "exchange-layout": { title: "Áreas da corretora", caption: "Organização típica das telas de negociação.", render: () => (
    <Frame w={760} h={380} title="Tela de negociação (esquema)">
      <Box x={20} y={42} w={720} h={36} lines={["Mercados   ·   Negociar   ·   Ativos   ·   Perfil"]} num={1} />
      <Box x={20} y={90} w={430} h={190} title="Gráfico" lines={["candles, indicadores, timeframes"]} num={2} />
      <Box x={462} y={90} w={120} h={190} title="Livro" lines={["compras", "vendas", "últimos negócios"]} num={3} />
      <Box x={594} y={90} w={146} h={190} title="Painel de ordem" lines={["Comprar/Vender", "tipo, preço", "quantidade", "stop e alvo"]} num={4} hl />
      <Box x={20} y={292} w={720} h={70} title="Ordens e posições" lines={["ordens abertas · posições · histórico"]} num={5} />
    </Frame>) },
  "bybit-accounts": { title: "Funding x Conta de Trading Unificada", caption: "Depósitos entram na Funding; saques saem da Funding; para negociar, transfira para a UTA.", render: () => (
    <Frame w={760} h={300} title="Contas dentro da sua conta">
      <Box x={20} y={110} w={150} h={70} title="Carteira externa" lines={["outra corretora/carteira"]} />
      <Box x={250} y={80} w={210} h={130} title="Conta de Financiamento" lines={["(Funding)", "recebe depósitos", "envia saques", "P2P, cartão, Earn"]} tone="a" num={1} />
      <Box x={540} y={80} w={200} h={130} title="Conta de Trading" lines={["Unificada (UTA)", "saldo usado nas ordens", "Spot e, onde permitido,", "derivativos"]} tone="g" num={2} hl />
      <Arrow x1={172} y1={130} x2={246} y2={130} label="depósito" />
      <Arrow x1={246} y1={165} x2={172} y2={165} label="saque" />
      <Arrow x1={462} y1={125} x2={536} y2={125} label="transferir" tone="g" />
      <Arrow x1={536} y1={170} x2={462} y2={170} label="voltar" />
      <text x={380} y={260} textAnchor="middle" fontSize={11.5} fill="var(--mt)">Transferência interna: imediata, sem rede e sem taxa de rede.</text>
    </Frame>) },
  "network-check": { title: "Checklist antes de transferir", caption: "Rede igual dos dois lados, endereço conferido no início e no fim, memo quando exigido, teste pequeno.", render: () => (
    <Frame w={760} h={340} title="Saque de cripto (esquema)">
      <Box x={20} y={44} w={420} h={280} title="Sacar USDT" lines={[]} />
      {[["Moeda", "USDT"], ["Rede", "TRON (TRC20)"], ["Endereço", "T9yD…kq3W"], ["Memo/Tag", "(se exigido)"], ["Valor", "10,00 (teste)"], ["Taxa", "conferir antes"]].map(([k, v], i) => (
        <g key={k}><text x={36} y={94 + i * 38} fontSize={11.5} fill="var(--mt)">{k}</text><rect x={130} y={78 + i * 38} width={290} height={26} rx={7} fill="var(--sf)" stroke={i === 1 || i === 2 ? C.g : "var(--bd2)"} strokeWidth={i === 1 || i === 2 ? 2 : 1} /><text x={142} y={95 + i * 38} fontSize={12} fill="var(--tx)">{v}</text>{(i === 1 || i === 2 || i === 4) && <Num x={428} y={91 + i * 38} n={i === 1 ? 1 : i === 2 ? 2 : 3} />}</g>))}
      <Box x={460} y={44} w={280} h={280} title="Conferência dupla" lines={["1. Mesma rede no destino", "2. Início e fim do endereço", "3. Teste com valor pequeno", "• Memo/tag preenchido?", "• Valor mínimo respeitado?", "• Endereço copiado agora,", "  da tela de depósito", "• ERC20 x BEP20: mesmo 0x!"]} tone="g" />
    </Frame>) },
  "bybit-transfer": { title: "Transferir para a carteira de trading", caption: "Ativos → Transferir → De Funding para UTA → moeda → quantidade → Confirmar.", render: () => (
    <Frame w={760} h={320} title="Transferir (esquema)">
      <Box x={180} y={44} w={400} h={262} title="Transferir" lines={[]} />
      <Box x={200} y={80} w={160} h={54} title="De" lines={["Financiamento"]} num={1} />
      <text x={380} y={112} textAnchor="middle" fontSize={18} fill="var(--mt)">⇄</text>
      <Box x={400} y={80} w={160} h={54} title="Para" lines={["Trading Unificada"]} num={2} hl />
      <Box x={200} y={146} w={360} h={44} title="Moeda: USDT" num={3} />
      <Box x={200} y={200} w={360} h={44} title="Quantidade: 100   (Máx.)" num={4} />
      <rect x={200} y={256} width={360} height={36} rx={10} fill="var(--g)" /><text x={380} y={279} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--on)">Confirmar</text>
      <Num x={566} y={258} n={5} />
    </Frame>) },
  "margin-bar": { title: "Nocional x margem", caption: "Com 10×, 600 USDT de margem controlam 6.000 USDT de posição. Uma queda de ~10% consome a margem.", render: () => (
    <Frame w={760} h={220} title="Margem (exemplo ilustrativo)">
      <rect x={40} y={70} width={680} height={40} rx={8} fill="var(--sf2)" stroke="var(--bd2)" /><text x={380} y={95} textAnchor="middle" fontSize={12.5} fill="var(--tx)">Valor nocional: 0,1 BTC × 60.000 = 6.000 USDT</text>
      <rect x={40} y={128} width={68} height={40} rx={8} fill="var(--g)" /><text x={120} y={153} fontSize={12.5} fill="var(--tx)">Margem inicial (10×): 600 USDT — o restante vem da alavancagem</text>
      <text x={40} y={198} fontSize={11.5} fill="var(--mt)">Risco real = quantidade × distância até o stop (não é a margem).</text>
    </Frame>) },
  "isolated-cross": { title: "Margem isolada x cruzada", caption: "Isolada: cada posição tem sua garantia. Cruzada: o saldo inteiro sustenta todas.", render: () => (
    <Frame w={760} h={260} title="Modos de margem">
      <Box x={20} y={46} w={350} h={196} title="Isolada" lines={["Posição A ← margem A", "Posição B ← margem B", "", "Liquidou A? Perde só a margem A.", "Liquidação mais próxima."]} tone="g" hl />
      <Box x={390} y={46} w={350} h={196} title="Cruzada" lines={["Posições A e B ← saldo inteiro", "", "Prejuízo em A consome saldo", "que sustentaria B.", "Liquidação mais distante, perda maior."]} tone="r" />
    </Frame>) },
  liquidation: { title: "Liquidação e alavancagem", caption: "Quanto maior a alavancagem, mais perto a liquidação. O stop precisa vir ANTES. Aproximação sem taxas.", render: () => {
    const lev = [2, 5, 10, 25, 50]; return (
    <Frame w={760} h={300} title="LONG com entrada 100 (aproximado)">
      <line x1={60} x2={60} y1={50} y2={270} stroke="var(--bd2)" />
      {[100, 90, 80, 70, 60, 50].map((v, i) => <g key={v}><text x={52} y={58 + i * 42} textAnchor="end" fontSize={11} fill="var(--mt)">{v}</text><line x1={60} x2={740} y1={54 + i * 42} y2={54 + i * 42} stroke="var(--bd)" /></g>)}
      <line x1={60} x2={740} y1={54 + 0.4 * 42} y2={54 + 0.4 * 42} stroke={C.r} strokeDasharray="5 4" /><text x={736} y={50 + 0.4 * 42} textAnchor="end" fontSize={11} fontWeight={600} fill={C.r}>Stop 98</text>
      {lev.map((l, i) => { const liq = 100 * (1 - 1 / l); const yy = 54 + (100 - liq) / 10 * 42; const x = 130 + i * 130;
        return <g key={l}><rect x={x - 26} y={54} width={52} height={yy - 54} rx={6} fill={liq >= 98 ? C.r : "var(--sf2)"} opacity={liq >= 98 ? 0.35 : 1} stroke="var(--bd2)" />
          <text x={x} y={Math.max(yy + 14, 70)} textAnchor="middle" fontSize={11} fontWeight={700} fill={liq >= 98 ? C.r : "var(--tx)"}>{l}× → {liq.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}</text></g>; })}
      <text x={400} y={292} textAnchor="middle" fontSize={11} fill="var(--mt)">Com 50× a liquidação (~98) coincide com o stop: alavancagem alta demais para este plano.</text>
    </Frame>); } },
  "order-panel": { title: "Painel de ordem em Futures (esquema numerado)", caption: "A ordem certa das etapas. Nomes e posições variam entre corretoras.", render: () => (
    <Frame w={760} h={470} title="Painel de ordem — derivativos (esquema)">
      <Box x={20} y={42} w={330} h={44} title="BTCUSDT · Perpétuo" num={1} />
      <Box x={20} y={96} w={160} h={44} title="Isolada" num={3} hl />
      <Box x={190} y={96} w={160} h={44} title="5×" num={4} />
      <rect x={20} y={150} width={160} height={40} rx={10} fill="var(--g)" /><text x={100} y={175} textAnchor="middle" fontWeight={700} fontSize={13} fill="var(--on)">Comprar / LONG</text>
      <rect x={190} y={150} width={160} height={40} rx={10} fill="var(--rd)" /><text x={270} y={175} textAnchor="middle" fontWeight={700} fontSize={13} fill="#fff">Vender / SHORT</text><Num x={350} y={150} n={5} />
      <Box x={20} y={200} w={330} h={44} title="Limitada  ·  A mercado  ·  Condicional" num={6} />
      <Box x={20} y={254} w={160} h={44} title="Preço 60.000" num={7} />
      <Box x={190} y={254} w={160} h={44} title="Qtd 0,0125" num={8} hl />
      <Box x={20} y={308} w={160} h={44} title="Stop 58.800" tone="r" num={9} />
      <Box x={190} y={308} w={160} h={44} title="Alvo 62.700" tone="g" num={10} />
      <rect x={20} y={364} width={330} height={40} rx={10} fill="var(--g)" /><text x={185} y={389} textAnchor="middle" fontWeight={700} fontSize={13} fill="var(--on)">Confirmar</text><Num x={350} y={364} n={12} />
      <Box x={380} y={42} w={360} h={44} title="Mercado: Spot · Derivativos (onde permitido)" num={2} />
      <Box x={380} y={96} w={360} h={256} title="Resumo antes de confirmar" lines={["Custo / margem: 150 USDT", "Valor da posição: 750 USDT", "Taxa estimada", "Preço de liquidação estimado", "→ precisa estar MUITO além do stop", "", "Risco no stop: 15 USDT (1% de 1.500)"]} num={11} hl />
      <Box x={20} y={416} w={720} h={44} title="Posições: PnL, stop e alvo ativos · botão Fechar (Reduce Only)" num={13} />
    </Frame>) },
  "drawdown-curve": { title: "Perda x ganho necessário para recuperar", caption: "Perdas grandes exigem ganhos desproporcionais.", render: () => {
    const rows = [[10, 11.1], [20, 25], [30, 42.9], [50, 100], [75, 300]]; return (
    <Frame w={760} h={300} title="Assimetria da recuperação">
      {rows.map(([l, g], i) => <g key={l}><text x={30} y={70 + i * 46} fontSize={12} fill="var(--tx)">Perda de {l}%</text>
        <rect x={150} y={56 + i * 46} width={l * 2.2} height={18} rx={4} fill="var(--rd)" opacity={0.7} />
        <rect x={150} y={76 + i * 46} width={Math.min(g * 1.8, 580)} height={10} rx={4} fill="var(--g)" />
        <text x={160 + Math.min(g * 1.8, 580)} y={86 + i * 46} fontSize={11.5} fontWeight={700} fill={C.g}>precisa +{g.toLocaleString("pt-BR")}%</text></g>)}
    </Frame>); } },
  "call-card": { title: "Como ler uma Call VIP", caption: "Exemplo ilustrativo de card. Os números são fictícios.", render: () => (
    <Frame w={760} h={330} title="Calls VIP · Ativas (exemplo)">
      <Box x={20} y={44} w={460} h={270} title="BTCUSDT   ·   LONG   ·   Cripto (futuros)" lines={[]} tone="g" />
      {[["Entrada", "60.000", "w"], ["Stop", "58.800  (−2,0%)", "r"], ["TP1", "61.500  (R/R 1,25)", "g"], ["TP2", "62.700  (R/R 2,25)", "g"], ["TP3", "64.000  (R/R 3,33)", "g"], ["TP4", "66.000  (R/R 5,00)", "g"], ["Alavancagem", "5× (sugestão)", "a"]].map(([k, v, t], i) => (
        <g key={k}><text x={40} y={92 + i * 30} fontSize={12} fill="var(--mt)">{k}</text><text x={170} y={92 + i * 30} fontSize={12.5} fontWeight={600} fill={C[t as Tone]}>{v}</text></g>))}
      <Num x={480} y={44} n={1} />
      <Box x={500} y={44} w={240} h={130} title="Leitura" lines={["1. Direção e ativo", "2. Entrada = referência", "3. Stop = invalidação", "4. TPs = saídas parciais"]} />
      <Box x={500} y={184} w={240} h={130} title="Você decide" lines={["• quanto arriscar (1%?)", "• se o preço ainda serve", "• onde operar (legalmente)", "Não há cópia automática."]} tone="a" />
    </Frame>) },
};

export function Figure({ name }: { name: string }) {
  const f = FIGS[name]; if (!f) return <p className="note">Ilustração indisponível ({name}).</p>;
  return <figure className="ac-fig">{f.render()}<figcaption><b>{f.title}.</b> {f.caption} <span className="ac-schema-tag">Ilustração esquemática — não é captura de tela real.</span></figcaption></figure>;
}
export const FIGURE_NAMES = Object.keys(FIGS);
