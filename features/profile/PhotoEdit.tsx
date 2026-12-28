"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { roomErr } from "@/lib/community";

/** Redesenha a foto no próprio aparelho: quadrada, 320 px. O servidor ainda tira o que o aparelho tiver gravado dentro do arquivo. */
async function shrink(f: File): Promise<Blob | null> {
  const url = URL.createObjectURL(f);
  try {
    const im = await new Promise<HTMLImageElement | null>((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; }); if (!im) return null;
    const s = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement("canvas"); c.width = c.height = 320; const x = c.getContext("2d"); if (!x || !s) return null; x.fillStyle = "#111"; x.fillRect(0, 0, 320, 320); x.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 320, 320);
    for (const q of [0.86, 0.7, 0.5, 0.35]) { const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q)); if (b && b.size <= 88_000) return b; } return null;
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}
/** Botões de trocar e apagar a foto do perfil, que é a mesma da comunidade. */
export function PhotoEdit({ has, onDone }: { has: boolean; onDone?: () => void }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), file = useRef<HTMLInputElement>(null), router = useRouter();
  async function send(init: RequestInit, ok: string) { const r = await fetch("/api/comunidade/foto", init).catch(() => null), j = await r?.json().catch(() => ({})); setBusy(false); setMsg({ ok: !!r?.ok, t: r?.ok ? ok : roomErr(j?.error) }); if (r?.ok) { onDone?.(); router.refresh(); } }
  async function pick(f?: File) { if (!f) return; setBusy(true); setMsg(null); const b = await shrink(f); if (!b) { setBusy(false); setMsg({ ok: false, t: "Não foi possível abrir essa imagem. Tente uma foto JPG ou PNG." }); return; } await send({ method: "POST", headers: { "content-type": "image/jpeg" }, body: b }, "Foto atualizada."); }
  return (<div className="ph-e"><div className="row"><input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} data-testid="pf-file" /><button type="button" className="btn s sm" disabled={busy} onClick={() => file.current?.click()} data-testid="pf-photo">{busy ? "Enviando…" : has ? "Trocar foto" : "Colocar foto"}</button>{has && <button type="button" className="btn s sm" disabled={busy} onClick={() => { setBusy(true); setMsg(null); void send({ method: "DELETE" }, "Foto apagada."); }}>Apagar foto</button>}</div>{msg && <p className={msg.ok ? "src" : "err"} role={msg.ok ? "status" : "alert"} data-testid="pf-photo-msg">{msg.t}</p>}</div>);
}
