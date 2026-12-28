"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import GuestButton from "@/components/auth/GuestButton";
import { useLogout } from "@/hooks/use-logout";
import { useSession } from "@/hooks/use-session";
import AccountLink from "./AccountLink";
import BrandMark from "./BrandMark";
import LanguageSwitch from "./LanguageSwitch";
import ThemeToggle from "./ThemeToggle";
import { isActive, visibleNavItems } from "./nav-items";
import styles from "./Navbar.module.css";

export default function Navbar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const session = useSession();
  // Logs out on the server first, then goes Home. If the server cannot be reached the session is still active, so say that.
  const { state: logoutState, logout } = useLogout();
  const onAuthPage = pathname === "/login" || pathname === "/signup";
  const authHidden = onAuthPage ? styles.authPageHidden : "";
  const [tapped, setTapped] = useState(false);
  const tapTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(tapTimer.current), []);

  // Tilts the mark for 600 ms on click or tap. The link still navigates; nothing is prevented.
  function tapBrand() {
    window.clearTimeout(tapTimer.current);
    setTapped(true);
    tapTimer.current = window.setTimeout(() => setTapped(false), 600);
  }

  return (
    <header data-print="hide" className={`${styles.mast} ${session.signedIn ? styles.compact : ""}`}>
      <div className={styles.inner}>
        <Link href="/" className={`${styles.brand} ${tapped ? styles.tap : ""}`} aria-label={t("brand")} onClick={tapBrand}>
          <BrandMark />
          <span className={styles.brandName}>indesk</span>
        </Link>

        <nav className={styles.nav} aria-label={t("main")}>
          {visibleNavItems(session.signedIn)
            .map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link key={item.key} href={item.href} className={`${styles.link} ${active ? styles.on : ""}`} aria-current={active ? "page" : undefined}>
                  {t(item.key)}
                </Link>
              );
            })}
        </nav>

        <div className={styles.right}>
          <LanguageSwitch />
          <ThemeToggle />
          {/* The slot is as wide as the wider answer (Log in / Sign up and the guest button, or name + Log out) in every state, so the bar
              does not move when the session becomes known. The two invisible layers only hold the room; they are hidden
              from everyone and cannot be focused. */}
          <span className={styles.slot}>
            <span className={styles.ghost} aria-hidden="true" inert>
              <span className={styles.pair}>
                <span className={styles.link}>{t("login")}</span>
                <span>/</span>
                <span className={styles.link}>{t("signup")}</span>
              </span>
              <GuestButton variant="primary" size="sm" className={styles.guest} />
            </span>
            <span className={styles.ghost} aria-hidden="true" inert>
              <span className={`${styles.link} ${styles.who}`}>WWWWWWWW</span>
              <span className={`${styles.link} ${styles.plainButton}`}>{t("logout")}</span>
            </span>
            <span className={styles.live}>
              {session.status === "unknown" ? null : session.user ? (
                <>
                  <AccountLink name={session.user.display_name} />
                  <button type="button" className={`${styles.link} ${styles.plainButton}`} onClick={logout} disabled={logoutState === "busy"} aria-live="polite">
                    {logoutState === "busy" ? t("logoutBusy") : logoutState === "failed" ? t("logoutFailed") : t("logout")}
                  </button>
                </>
              ) : (
                <>
                  <span className={`${styles.pair} ${authHidden}`}>
                    <Link href="/login" className={styles.link}>
                      {t("login")}
                    </Link>
                    <span aria-hidden="true">/</span>
                    <Link href="/signup" className={styles.link}>
                      {t("signup")}
                    </Link>
                  </span>
                  <GuestButton variant="primary" size="sm" className={styles.guest} />
                </>
              )}
            </span>
          </span>
        </div>
      </div>
    </header>
  );
}
