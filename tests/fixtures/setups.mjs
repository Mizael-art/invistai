/** Cenários sintéticos do Achador de calls — usados nos testes unitários e no simulador da Binance (tests/mock-server.mjs). */
/** Velas a partir de um caminho de fechamentos (pavio pequeno proporcional ao passo). */
export function fromPath(path, t0, tfMs, wick = 0.15) {
  return path.slice(1).map((c, i) => { const o = path[i]; const w = Math.abs(c - o) * wick + Math.abs(o) * 0.0004; return { t: t0 + i * tfMs, o, h: Math.max(o, c) + w, l: Math.min(o, c) - w, c, v: 100 }; });
}
/** Zigue-zague com deriva: sobe `up` passos, desce `dn`. */
export function zz(n, start, up, dn, step) {
  const p = [start]; while (p.length < n + 1) { for (let k = 0; k < up && p.length < n + 1; k++) p.push(p[p.length - 1] + step); for (let k = 0; k < dn && p.length < n + 1; k++) p.push(p[p.length - 1] - step); }
  return p;
}
const M = 60_000, H1 = 60 * M, H4 = 4 * H1, M15 = 15 * M;

/** Cenário de compra: 4h em alta, 1h com BOS de alta + pullback de ~50% e 15m rompendo para cima na última vela fechada. */
export function longScenario(opts = {}) {
  const now = opts.now ?? Date.UTC(2026, 10, 20, 12, 1);
  // 4h: tendência de alta ampla terminando perto de 140 com topos acima (resistências antigas não existem acima → alvo vem do 1h/4h)
  const p4 = zz(200, 60, 6, 3, 1.2); // termina ~ 60 + (200/9)*3*1.2 ≈ 140
  const c4 = fromPath(p4, now - (p4.length - 1) * H4 - H4, H4);
  // 1h: alta em zigue-zague, depois perna forte (BOS), topo H, e pullback
  const base = zz(150, 120, 5, 3, 0.5);                 // 120 → ~ 157
  const last = base[base.length - 1];
  const leg = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => last + k * 1.0);   // perna de alta +8 (rompe topos → BOS)
  const top = leg[leg.length - 1];
  const pbDepth = opts.deep ? 12 : opts.ob ? 9.2 : 4.4;                // ~55% da perna (ou fundo abaixo da origem quando deep)
  const pull = [1, 2, 3, 4].map((k) => top - (pbDepth * k) / 4);
  const p1 = [...base, ...leg, ...pull, pull[pull.length - 1] + 0.15];
  const c1 = fromPath(p1, now - (p1.length - 1) * H1 - 60 * M + M, H1);   // última vela de 1h fecha 1 min antes de agora
  // 15m: queda organizada (topos/fundos mais baixos) até o fundo do pullback e, na última vela, rompimento do último topo
  const pb = pull[pull.length - 1];
  const down = zz(90, pb + 4, 2, 4, 0.25);               // desce para perto do fundo
  const shift = pb - Math.min(...down.slice(-12)) + 0.05; const d2 = down.map((v) => v + shift);
  const lastHigh = Math.max(...d2.slice(-8));
  const p15 = opts.trigger === false ? [...d2, d2[d2.length - 1] - 0.1] : [...d2, lastHigh + 0.6];
  const c15 = fromPath(p15, now - (p15.length - 1) * M15 - M15 + M, M15);
  return { c4, c1, c15, now };
}
export const mirror = (cs) => cs.map((c) => ({ t: c.t, o: 10000 / c.o, h: 10000 / c.l, l: 10000 / c.h, c: 10000 / c.c, v: c.v }));

/** Cenário de varrida: 1h caindo, última vela fura o fundo anterior e fecha de volta acima (pavio longo); 15m faz CHOCH de alta depois. */
export function sweepScenario(opts = {}) {
  const now = opts.now ?? Date.UTC(2026, 10, 20, 12, 1);
  const p4 = zz(200, 100, 5, 3, 1.0);                                   // 4h em alta (a queda do 1h é correção)
  const c4 = fromPath(p4, now - (p4.length - 1) * H4 - H4, H4);
  const p1 = zz(150, 200, 3, 5, 0.5);                                   // 1h em queda (fundos mais baixos)
  const tail = [0, 1, 2, 3, 4].map((k) => p1[p1.length - 1] + (k % 2 ? 0.3 : 0.6));   // respiro: confirma o último fundo
  const path1 = [...p1, ...tail];
  const c1 = fromPath(path1, now - path1.length * H1 + M, H1);
  const lows1 = c1.slice(-12, -1).map((c) => c.l); const ref = Math.min(...lows1);
  const lastC = c1[c1.length - 1].c;
  c1.push({ t: c1[c1.length - 1].t + H1, o: lastC, h: lastC + 0.3, l: ref - 2.5, c: ref + 0.8, v: 300 });   // varrida (vela que fecha antes de "agora")
  c1.forEach((c, i) => (c.t = now - (c1.length - i) * H1 - M));          // última vela de 1h já fechada
  // 15m: depois da varrida, pequena queda e rompimento do último topo (CHOCH de alta)
  const d = zz(90, ref + 4, 2, 4, 0.25); const sh = ref + 0.6 - Math.min(...d.slice(-10)); const d2 = d.map((v) => v + sh);
  const p15 = opts.choch === false ? [...d2, d2[d2.length - 1] - 0.05] : [...d2, Math.max(...d2.slice(-8)) + 0.5];
  const c15 = fromPath(p15, now - (p15.length - 1) * M15 - M15 + M, M15);
  return { c4, c1, c15, now, ref };
}

/** Cenário de lateralização: 1h andando de lado ~1 dia, vela forte fecha acima, volta para retestar o topo da lateral e segura; 15m rompe para cima. */
export function rangeScenario(opts = {}) {
  const now = opts.now ?? Date.UTC(2026, 10, 20, 12, 1);
  const p4 = zz(200, 60, 5, 3, 0.4); const c4 = fromPath(p4, now - (p4.length - 1) * H4 - H4, H4);
  const trend = zz(120, 80, 5, 3, 0.15);                                      // alta lenta antes
  const base = trend[trend.length - 1];
  const box = []; for (let i = 0; i < 26; i++) box.push(base + [0, 0.6, 1.1, 0.5, -0.1, 0.4, 0.9, 0.3][i % 8]);   // lateral entre ~base-0.1 e base+1.1
  const brk = [base + 1.9, base + 2.6];                                       // rompimento com fechamento fora
  const back = opts.fail ? [base + 1.4, base + 0.4] : [base + 2.0, base + 1.35]; // reteste do topo (~base+1.1) — ou volta para dentro
  const path1 = [...trend, ...box, ...brk, ...back, back[back.length - 1] + 0.05];
  const c1 = fromPath(path1, now - (path1.length - 1) * H1 - H1 + M, H1);
  const rt = Math.min(...c1.slice(-3).map((c) => c.l));
  const d = zz(90, rt + 1.5, 2, 4, 0.08); const sh = rt + 0.05 - Math.min(...d.slice(-10)); const d2 = d.map((v) => v + sh);
  const p15 = [...d2, Math.max(...d2.slice(-8)) + 0.2];
  const c15 = fromPath(p15, now - (p15.length - 1) * M15 - M15 + M, M15);
  return { c4, c1, c15, now, top: base + 1.1 };
}
