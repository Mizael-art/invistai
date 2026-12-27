import type { Art } from "@/lib/guide/content";
import { Icon } from "@/components/ui/Icon";

/** Desenhos do guia "Colocar na tela inicial": celular simplificado com o botão certo destacado. Não são prints do sistema (os nomes mudam um pouco entre versões). */
const Share = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3.5M8 7l4-3.8L16 7M7 10.5H5.5v10h13v-10H17" /></svg>;
const Plus = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4.5" /><path d="M12 8.5v7M8.5 12h7" /></svg>;
const Dots = ({ v = false }: { v?: boolean }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{[5, 12, 19].map((p) => <circle key={p} cx={v ? 12 : p} cy={v ? p : 12} r="1.9" />)}</svg>;
const App = () => <span className="ia-app"><img src="/icons/tradeonai-192.png" alt="" width={48} height={48} /></span>;
const Page = () => <div className="ia-pg" aria-hidden="true"><App /><i /><i /><i /></div>;
const Row = ({ t, ic, on }: { t: string; ic?: React.ReactNode; on?: boolean }) => <span className={`ia-row${on ? " on" : ""}`}>{t}{ic}</span>;
const LABEL: Record<Art, string> = { ios1: "iPhone: três pontinhos do Safari e, no menu, Compartilhar", ios2: "iPhone: lista com Adicionar à Tela de Início destacado", ios3: "iPhone: tela com o ícone do TRADEON e o botão Adicionar", and1: "Android: três pontinhos no alto do Chrome", and2: "Android: menu com Adicionar à tela inicial destacado", and3: "Android: janela com o botão Instalar", fim: "Tela inicial do celular com o ícone do TRADEON" };
export function InstallArt({ id }: { id: Art }) {
  return (<figure className={`ia-ph ${id}`} role="img" aria-label={LABEL[id]} data-testid="install-art">
    {id === "ios1" && <><Page /><div className="ia-pop b"><Row t="Compartilhar" ic={<Share />} on /><Row t="Favoritos" /></div><div className="ia-bar"><span className="ia-url">tradeon</span><b className="ia-hit"><Dots /></b></div></>}
    {id === "ios2" && <><Page /><div className="ia-sheet"><Row t="Copiar" ic={<Icon name="copy" size={18} />} /><Row t="Adicionar aos Favoritos" ic={<Icon name="star" size={18} />} /><Row t="Adicionar à Tela de Início" ic={<Plus />} on /></div></>}
    {id === "ios3" && <div className="ia-add"><div><span>Cancelar</span><b className="ia-hit t">Adicionar</b></div><div className="ia-nm"><App /><span>TradeonAI</span></div><Row t="Abrir como app" ic={<em className="ia-sw" />} /></div>}
    {id === "and1" && <><div className="ia-bar top"><span className="ia-url">tradeon</span><b className="ia-hit"><Dots v /></b></div><Page /></>}
    {id === "and2" && <><div className="ia-bar top"><span className="ia-url">tradeon</span><b><Dots v /></b></div><Page /><div className="ia-pop a"><Row t="Nova guia" /><Row t="Favoritos" /><Row t="Adicionar à tela inicial" ic={<Plus />} on /><Row t="Configurações" /></div></>}
    {id === "and3" && <><Page /><div className="ia-dlg"><div className="ia-nm"><App /><span>TradeonAI</span></div><div><span>Cancelar</span><b className="ia-hit t">Instalar</b></div></div></>}
    {id === "fim" && <div className="ia-home">{Array.from({ length: 12 }, (_, i) => i === 5 ? <div key={i}><App /><span>TradeonAI</span></div> : <i key={i} />)}</div>}
  </figure>);
}
