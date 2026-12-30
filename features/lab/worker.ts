/// <reference lib="webworker" />
import { runJob, type Job } from "@/lib/lab/jobs";
/** Um trabalho por vez, longe da tela. Cancelar = encerrar o worker. */
self.onmessage = (e: MessageEvent<Job>) => { let at = 0; try { const out = runJob(e.data, (done, all, best) => { const n = Date.now(); if (n - at < 80 && done < all) return; at = n; self.postMessage({ t: "p", done, all, best }); }); self.postMessage({ t: "ok", out }); } catch (x) { self.postMessage({ t: "err", m: (x as Error).message, l: (x as { line?: number }).line }); } };
