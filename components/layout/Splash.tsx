import { Logo } from "@/components/ui/Logo";

/** Abertura animada: as barras sobem uma a uma, a estrela acende e o nome aparece (~2,4 s) a cada vez que o app é aberto/recarregado (navegação interna não repete).
 *  Ativada por um script no <head> antes da primeira pintura (sem "piscar" o conteúdo). Com "reduzir movimento" a abertura é curta
 *  e estática. Não aparece para navegadores automatizados (testes), para não bloquear a interface deles. */
export const SPLASH_SCRIPT = `(function(){try{if(navigator.webdriver)return;var d=document.documentElement,r=matchMedia('(prefers-reduced-motion: reduce)').matches,t=r?700:2400;d.classList.add('splash');setTimeout(function(){d.classList.add('splash-out')},t);setTimeout(function(){d.classList.remove('splash','splash-out')},t+450)}catch(e){}})();`;
export function Splash() {
  return (<div className="splash-ov" aria-hidden="true">
    <div className="splash-in">
      <Logo />
      <div className="splash-line"><i /></div>
    </div>
  </div>);
}
