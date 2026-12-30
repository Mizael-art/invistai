import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { Toaster } from "@/features/notifications/Toaster";
import { Welcome } from "@/features/guide/Welcome";
import { StepUpHost } from "@/features/security/StepUpHost";
import { BottomNav } from "./BottomNav";
import { getPrefs } from "@/lib/i18n/server";
import { getSessionUser } from "@/services/session";
import { dict } from "@/lib/i18n/dictionary";
import { NavTracker } from "./NavTracker";
import { ScrollKeeper } from "./ScrollKeeper";
import { Ticker } from "./Ticker";
import { Suspense } from "react";
import { EmailBanner } from "@/features/auth/EmailBanner";
import { unreadCount } from "@/services/notifications";
import { isAdmin } from "@/services/calls";
import { aiCredits } from "@/services/subscription";
import { getPc } from "@/lib/pc";
import { PcShell } from "@/features/pc/PcShell";
import { myPhoto } from "@/services/profile";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const { lang, theme } = await getPrefs();
  const user = await getSessionUser();
  const labels = dict[lang] as unknown as Record<string, string>;
  const [unread, admin, credits, photo] = user ? await Promise.all([unreadCount(user.id), isAdmin(), aiCredits().catch(() => null), myPhoto()]) : [null, false, null, null];
  const initials = user ? ((user.name ?? user.email ?? "?").trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "?") : null;
  const pc = await getPc(); if (pc.on) return <PcShell user={initials ? { initials, admin, photo } : null} unread={unread} credits={credits?.left ?? null} labels={labels} version={pc.version} banner={!!user && !user.emailConfirmed}>{children}</PcShell>;
  return (
    <div className="app">
      <Sidebar labels={labels} unread={unread} admin={admin} />
      <div className="app-sc">
        <Header lang={lang} theme={theme} user={initials ? { initials, admin, photo } : null} unread={unread} labels={labels} credits={credits?.left ?? null} />
        <Suspense fallback={<div className="tk tk-sk" />}><Ticker /></Suspense>
        {user && !user.emailConfirmed && <EmailBanner />}
        <main id="main">{children}</main>
      </div>
      <BottomNav labels={labels} admin={admin} />
      {initials ? <><Toaster /><StepUpHost /></> : null}
      <Welcome auto={!!user?.needsTour} name={user?.name ?? null} />
      <NavTracker /><ScrollKeeper />
    </div>
  );
}
