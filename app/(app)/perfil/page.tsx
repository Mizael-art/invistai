import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { dict } from "@/lib/i18n/dictionary";
import { getSessionUser } from "@/services/session";
import { getProfile, myPhoto } from "@/services/profile";
import { getPrefsFor } from "@/services/preferences";
import { NEWS_CATEGORIES } from "@/services/news/categories";
import { NOTIFICATION_CATEGORIES } from "@/schemas/preferences";
import { clock } from "@/lib/format";
import { myReferral } from "@/services/subscription";
import { ReferralCard } from "@/features/credits/Referral";
import { PhotoEdit } from "@/features/profile/PhotoEdit";
import { ProfileForm } from "@/features/profile/ProfileForm";
import { AppPrefs } from "@/features/profile/AppPrefs";
import { SecurityCard } from "@/features/security/SecurityCard";
import { CategoryPrefs } from "@/features/profile/CategoryPrefs";
import { SessionsCard } from "@/features/profile/SessionsCard";
import { DeleteAccount } from "@/features/profile/DeleteAccount";
import Link from "next/link";
import { ResendConfirmation } from "@/features/auth/ResendConfirmation";

export const metadata: Metadata = { title: "Perfil — TRADEON" };
export default async function Perfil() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Fperfil");                       // o middleware já protege; defesa extra
  const { lang, themePref, tr } = await getPrefs(); const labels = dict[lang] as unknown as Record<string, string>;
  const [profile, prefs, ref, photo] = await Promise.all([getProfile(user.id), getPrefsFor(user.id), myReferral(), myPhoto()]);
  const name = profile.name ?? user.name ?? "", initials = ((name || user.email || "?").trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase()) || "?";
  return (<>
    <div><h1>{tr("pf.title")}</h1><p className="mt">{tr("pf.sub")}</p></div>
    <div className="card row" style={{ gap: 16 }}>
      <div className="av" style={{ width: 64, height: 64, display: "grid", placeItems: "center", fontSize: 22 }} aria-hidden="true">{photo ? <img src={photo} alt="" className="av-i" /> : initials}</div>
      <div style={{ flex: 1 }}><h2 style={{ fontSize: 22, margin: 0 }} data-testid="pf-name-title">{name || user.email}</h2><p className="mt">{user.email}</p>
        <div className="row"><span className={`bd ${user.emailConfirmed ? "" : "a"}`}>{tr(user.emailConfirmed ? "pf.emailOk" : "pf.emailPending")}</span>
          {user.createdAt && <span className="src">{tr("pf.since", { date: clock(user.createdAt, lang).split(",")[0] })}</span>}</div><PhotoEdit has={!!photo} /></div>
      {!user.emailConfirmed && <ResendConfirmation labels={{ btn: labels["rs.btn"], wait: labels["rs.wait"], busy: labels["rs.busy"], sent: labels["rs.sent"], fail: labels["rs.fail"], rate: labels["rs.rate"], notConfigured: labels["rs.notConfigured"] }} />}
    </div>
    {ref && <ReferralCard r={ref} />}
    <div className="grid g2 pfg">
      <div className="card"><ProfileForm name={name} phone={profile.phone ?? ""} email={user.email ?? ""} labels={labels} /></div>
      <div className="card"><AppPrefs theme={themePref} lang={lang} labels={labels} /></div>
      <SecurityCard />
      <p className="src" style={{ textAlign: "center", gridColumn: "1 / -1" }}><a href="/termos">Termos de uso</a> · <a href="/privacidade">Privacidade</a></p>
      <div className="card"><CategoryPrefs kind="news" cats={NEWS_CATEGORIES.map((c) => ({ key: c.key, label: c.label[lang] }))} initial={prefs.news} title={labels["pf.newsCats"]} hint={labels["pf.newsHint"]} labels={labels} /></div>
      <div className="card"><CategoryPrefs kind="notifications" cats={NOTIFICATION_CATEGORIES.map((k) => ({ key: k, label: labels[`pf.nc.${k}`] }))} initial={prefs.notifications} title={labels["pf.notifCats"]} hint={labels["pf.notifHint"]} labels={labels} /></div>
      <div className="card"><SessionsCard labels={labels} /></div>
      <div className="card" data-testid="delete-card"><DeleteAccount labels={labels} /></div>
      <div className="card" data-testid="support-card"><h2>{tr("sp.card")}</h2><p>{tr("sp.cardText")}</p><Link href="/suporte" className="btn s" style={{ textDecoration: "none" }}>{tr("sp.link")}</Link></div>
    </div>
  </>);
}
