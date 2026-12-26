import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
/** Botão que leva ao teste no passado já com o método escolhido. */
export function TestLink({ m }: { m: "bot" | "ia24" | "claude" }) { return <Link href={`/testar?m=${m}`} className="btn" data-testid="test-link"><Icon name="market" size={18} />Teste simulado</Link>; }
