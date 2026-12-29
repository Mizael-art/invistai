/** Redesenha a imagem no próprio aparelho, com até 1.600 px, para caber no envio. Devolve o JPEG e a versão base64. */
export async function shrinkShot(f: File): Promise<{ url: string; b64: string } | null> {
  const src = URL.createObjectURL(f);
  try {
    const im = await new Promise<HTMLImageElement | null>((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); if (!im?.naturalWidth) return null;
    for (const lado of [1600, 1280, 1000]) {
      const k = Math.min(1, lado / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(64, Math.round(im.naturalWidth * k)); c.height = Math.max(64, Math.round(im.naturalHeight * k));
      const x = c.getContext("2d"); if (!x) return null; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, c.width, c.height);
      for (const q of [0.88, 0.76, 0.62]) { const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q)); if (b && b.size <= 580_000) { const a = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return { url: URL.createObjectURL(b), b64: btoa(s) }; } }
    } return null;
  } catch { return null; } finally { URL.revokeObjectURL(src); }
}
