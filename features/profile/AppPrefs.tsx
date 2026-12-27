"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ACCENTS, applyAccent, applyThemePref, applyUi, lookOf, readAccent, readThemePref, readUi, type Accent, type Look, type ThemePref, type Ui } from "@/lib/theme";

type L = Record<string, string>;
const LOOKS: [Look, string, string, string][] = [["dia", "Dia verde", "Day green", "Limpo, cartões verdes"], ["diapb", "Dia preto e branco", "Day black & white", "Limpo, cartões pretos"], ["neon", "Neon", "Neon", "Escuro com brilho"], ["classic", "Clássico", "Classic", "Preto e dourado"]];
/** Tema (Escuro, Claro ou Sistema) aplica na hora; Escuro/Claro também ficam salvos na conta. Idioma recarrega para aplicar. */
export function AppPrefs({ theme, lang, labels }: { theme: "dark" | "light" | "system"; lang: "pt" | "en"; labels: L }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const [tp, setTp] = useState<ThemePref>(theme);
  const [ac, setAc] = useState<Accent>("neon"); const [ui, setUi] = useState<Ui>("dia"); const router = useRouter(); const look = lookOf(ui, ac);
  useEffect(() => { setTp(readThemePref()); setAc(readAccent()); setUi(readUi()); }, []);
  async function put(body: { theme?: string; lang?: string }) {
    const r = await fetch("/api/preferences/app", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) return null;
    const j = (await r.json().catch(() => ({}))) as { error?: string }; return labels[`pf.err.${j.error}`] ?? labels["pf.err.unavailable"];
  }
  async function setTheme(v: ThemePref) {
    if (busy || v === tp) return; applyThemePref(v); setTp(v); setErr(null); setOk(null);
    if (v === "system") { setOk(labels["pf.systemNote"]); return; }
    setBusy(true);
    try { const e = await put({ theme: v }); if (e) setErr(e); else setOk(labels["pf.prefsSaved"]); } catch { setErr(labels["au.err.network"]); }
    setBusy(false);
  }
  async function setLang(v: string) {
    if (busy || v === lang) return; setBusy(true); setErr(null);
    try { const e = await put({ lang: v }); if (!e) { window.location.reload(); return; } setErr(e); } catch { setErr(labels["au.err.network"]); }
    setBusy(false);
  }
  const seg = (label: string, items: [string, string][], cur: string, key: string, on: (v: string) => void) => (
    <div className="field"><span id={`seg-${key}`} style={{ fontSize: 13, color: "var(--mt)" }}>{label}</span>
      <div className="seg" role="group" aria-labelledby={`seg-${key}`}>{items.map(([v, l]) => (<button key={v} type="button" className={cur === v ? "on" : ""} aria-pressed={cur === v} disabled={busy} onClick={() => on(v)}>{l}</button>))}</div></div>);
  return (<section aria-label={labels["pf.prefs"]}><h2>{labels["pf.prefs"]}</h2>
    {seg(labels["pf.theme"], [["dark", labels["pf.dark"]], ["light", labels["pf.light"]], ["system", labels["pf.system"]]], tp, "theme", (v) => setTheme(v as ThemePref))}
    <div className="field" id="visual"><span id="seg-ui" style={{ fontSize: 13, color: "var(--mt)" }}>{lang === "en" ? "App style" : "Visual do app"}</span>
      <div className="vis" role="group" aria-labelledby="seg-ui" data-testid="ui-style">{LOOKS.map(([v, pt, en, sub]) => (<button key={v} type="button" className={`vis-${v}`} aria-pressed={look === v} data-ui-opt={v} onClick={() => { setAc(applyUi(v)); setUi(readUi()); router.refresh(); }}><i aria-hidden="true"><u /><u /><u /></i><b>{lang === "en" ? en : pt}</b>{lang !== "en" && <small>{sub}</small>}</button>))}</div></div>
    <div className="field" id="cores"><span id="seg-accent" style={{ fontSize: 13, color: "var(--mt)" }}>Cor do app</span>
      <div className="pal" role="group" aria-labelledby="seg-accent" data-testid="palette">{ACCENTS.map((a) => (<button key={a.id} type="button" aria-pressed={ac === a.id} onClick={() => { applyAccent(a.id); setAc(a.id); }} style={{ ["--c" as string]: a.color }} data-accent={a.id}><i />{a.label}</button>))}</div></div>
    {seg(labels["pf.lang"], [["pt", labels["pf.pt"]], ["en", labels["pf.en"]]], lang, "lang", setLang)}
    {ok && <p className="src" role="status">{ok}</p>}
    {err && <div role="alert" className="err">{err}</div>}</section>);
}
