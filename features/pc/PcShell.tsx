import "./pc.css";
import { Toaster } from "@/features/notifications/Toaster";
import { StepUpHost } from "@/features/security/StepUpHost";
import { EmailBanner } from "@/features/auth/EmailBanner";
import { NavTracker } from "@/components/layout/NavTracker";
import { PcBar } from "./PcBar";
import { PcStatus } from "./PcStatus";
/** Casca do app de PC: barra com abas de trabalho, busca de comandos e barra de estado. Não usa o cabeçalho nem o menu do site. */
export function PcShell({ children, user, unread, credits, labels, version, banner }: { children: React.ReactNode; user: { initials: string; admin: boolean; photo: string | null } | null; unread: number | null; credits: number | null; labels: Record<string, string>; version: string | null; banner: boolean }) {
  return <div className="pcx"><PcBar user={user} unread={unread} credits={credits} labels={labels} version={version} /><div className="pcx-b app-sc">{banner && <EmailBanner />}<main id="main">{children}</main></div><PcStatus version={version} />{user && <><Toaster /><StepUpHost /></>}<NavTracker /></div>;
}
