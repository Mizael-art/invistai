import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
/** Banner da TRADEON IA no Início (só no visual neon; escondido no clássico). */
export function AiBanner() {
  return (<Link href="/ia" className="aib" data-testid="ai-banner"><span className="aib-t">TRADEON <i>IA</i></span><span className="aib-s">Análises · Sinais · Estratégias</span><span className="aib-go">Acessar agora <Icon name="chevronDown" size={15} /></span></Link>);
}
