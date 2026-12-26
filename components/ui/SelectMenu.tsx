"use client";
import { useEffect } from "react";
import { menuKey, menuLayout, type MenuOpt } from "@/lib/selectMenu";

/** Menu do TRADEON para TODAS as caixas de seleção do app. O <select> continua sendo o campo de verdade (formulários, leitor de tela, React):
 *  aqui só a lista do sistema é trocada pela nossa. Computador: lista ancorada na caixa. Celular: gaveta embaixo. Muitos valores curtos (1x…50x): grade.
 *  No iPhone e iPad fica o seletor do próprio sistema, que não pode ser trocado com segurança. */
export function SelectMenu() {
  useEffect(() => {
    if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return;
    let close: ((back: boolean) => void) | null = null, owner: HTMLSelectElement | null = null;
    const setValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
    const el = (tag: string, cls: string, attrs: Record<string, string> = {}) => { const e = document.createElement(tag); e.className = cls; for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

    function open(sel: HTMLSelectElement) {
      close?.(false); if (sel.disabled) return;
      const opts: MenuOpt[] = [...sel.options].filter((o) => !o.hidden).map((o) => ({ value: o.value, label: o.text.trim(), disabled: o.disabled || (o.parentElement as HTMLOptGroupElement).disabled === true }));
      if (!opts.length) return;
      let at = Math.max(0, opts.findIndex((o) => o.value === sel.value)); const { grid, cols } = menuLayout(opts.map((o) => o.label)); const sheet = window.matchMedia("(max-width:640px)").matches;
      const title = sel.getAttribute("aria-label") || sel.labels?.[0]?.querySelector("span")?.textContent || sel.labels?.[0]?.textContent || "";
      const root = el("div", `tsm${sheet ? " sheet" : ""}`), box = el("div", "tsm-box"), list = el("div", `tsm-list${grid ? " grid" : ""}`, { role: "listbox", tabindex: "-1", "aria-label": title.trim() || "Opções" });
      if (grid) list.style.setProperty("--tsm-c", String(cols));
      if (sheet) { box.append(el("i", "tsm-grip")); const h = el("div", "tsm-h"); h.textContent = title.trim(); if (h.textContent) box.append(h); }
      const items = opts.map((o, i) => { const d = el("div", "tsm-o", { role: "option", id: `tsm-o-${i}`, "aria-selected": String(o.value === sel.value) }); const s = el("span", ""); s.textContent = o.label; d.append(s); if (o.disabled) d.setAttribute("aria-disabled", "true"); d.dataset.i = String(i); list.append(d); return d; });
      box.append(list); root.append(box); document.body.append(root); owner = sel; sel.setAttribute("aria-expanded", "true"); sel.classList.add("tsm-open");

      const mark = (i: number, scroll = true) => { items[at]?.classList.remove("at"); at = i; items[at].classList.add("at"); list.setAttribute("aria-activedescendant", items[at].id); if (scroll) items[at].scrollIntoView({ block: "nearest" }); };
      const place = () => {
        if (sheet) return; if (!sel.isConnected) { done(false); return; }
        const anchor = (sel.closest(".bx-dd") as HTMLElement | null) ?? sel, r = anchor.getBoundingClientRect(), w = Math.max(r.width, grid ? 268 : 168), below = innerHeight - r.bottom - 14, above = r.top - 14, up = below < Math.min(300, box.scrollHeight) && above > below;
        box.style.width = `${w}px`; box.style.maxHeight = `${Math.min(360, Math.max(140, up ? above : below))}px`; box.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
        if (up) { box.style.top = "auto"; box.style.bottom = `${innerHeight - r.top + 6}px`; } else { box.style.bottom = "auto"; box.style.top = `${r.bottom + 6}px`; }
        box.dataset.up = String(up);
      };
      const done = (back: boolean) => {
        if (owner !== sel) return; owner = null; close = null; root.remove(); sel.removeAttribute("aria-expanded"); sel.classList.remove("tsm-open");
        removeEventListener("scroll", onScroll, true); removeEventListener("resize", place); if (back && sel.isConnected) sel.focus({ preventScroll: true });
      };
      const pick = (i: number) => { const o = opts[i]; if (!o || o.disabled) return; const changed = o.value !== sel.value; done(true); if (changed) { setValue.call(sel, o.value); sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true })); } };
      const onScroll = (e: Event) => { if (!root.contains(e.target as Node)) place(); };
      // eventos presos ao menu: não chegam às janelas por trás (que fecham com clique fora ou Esc)
      for (const t of ["mousedown", "pointerdown", "touchstart", "click"]) root.addEventListener(t, (e) => e.stopPropagation());
      root.addEventListener("mousedown", (e) => { if (e.target === root) { e.preventDefault(); done(true); } });
      list.addEventListener("mousemove", (e) => { const i = (e.target as HTMLElement).closest<HTMLElement>(".tsm-o")?.dataset.i; if (i && +i !== at) mark(+i, false); });
      list.addEventListener("click", (e) => { const i = (e.target as HTMLElement).closest<HTMLElement>(".tsm-o")?.dataset.i; if (i) pick(+i); });
      root.addEventListener("keydown", (e) => {
        e.stopPropagation(); if (e.key === "Tab") { done(true); return; } if (e.key === "Escape") { e.preventDefault(); done(true); return; } if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(at); return; }
        const n = menuKey(e.key, at, opts, grid ? cols : 1); if (n !== null) { e.preventDefault(); mark(n); }
      });
      close = done; place(); mark(at, false); items[at].scrollIntoView({ block: "center" }); list.focus({ preventScroll: true }); addEventListener("scroll", onScroll, true); addEventListener("resize", place);
    }
    const target = (e: Event) => { const s = e.target as Element | null; return s instanceof HTMLSelectElement && !s.multiple && s.size <= 1 ? s : null; };
    const down = (e: MouseEvent) => { const s = target(e); if (!s || e.button !== 0) return; e.preventDefault(); if (owner === s) close?.(true); else open(s); };
    const key = (e: KeyboardEvent) => { const s = target(e); if (s && !e.ctrlKey && !e.metaKey && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); open(s); } };
    document.addEventListener("mousedown", down, true); document.addEventListener("keydown", key, true);
    return () => { close?.(false); document.removeEventListener("mousedown", down, true); document.removeEventListener("keydown", key, true); };
  }, []);
  return null;
}
