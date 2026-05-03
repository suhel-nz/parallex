import Link from "next/link";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { signOut } from "@/app/auth/actions";
import { AboutIcon, CouncilsIcon, HomeIcon, LogOutIcon, MenuIcon, RunsIcon, UsageIcon } from "@/components/Icons";
import { NavBrand } from "@/components/NavBrand";
import { SidebarToggleButton } from "@/components/SidebarToggleButton";
import { ThemeToggle } from "@/components/ThemeToggle";

type NavKey = "new-run" | "runs" | "councils" | "usage" | "about";
type NavIcon = ComponentType<SVGProps<SVGSVGElement>>;

const navItems: { key: NavKey; label: string; href: string; Icon: NavIcon }[] = [
  { key: "new-run", label: "New inquiry", href: "/", Icon: HomeIcon },
  { key: "runs", label: "Inquiries", href: "/runs", Icon: RunsIcon },
  { key: "councils", label: "Assemblies", href: "/councils", Icon: CouncilsIcon },
  { key: "usage", label: "Usage", href: "/usage", Icon: UsageIcon },
  { key: "about", label: "About", href: "/about", Icon: AboutIcon },
];

export function AppShell({
  active,
  children,
  userEmail,
}: {
  active: NavKey;
  children: ReactNode;
  userEmail?: string | null;
}) {
  return (
    <div className="app-shell sidebar-collapsed">
      <header className="app-topbar">
        <NavBrand />
        <details className="mobile-menu">
          <summary className="button secondary mobile-menu-trigger" aria-label="Open navigation menu">
            <MenuIcon className="button-icon" />
          </summary>
          <div className="mobile-menu-panel">
            <nav className="mobile-nav-links" aria-label="Primary navigation">
              {navItems.map((item) => {
                const Icon = item.Icon;

                return (
                  <Link
                    aria-current={active === item.key ? "page" : undefined}
                    className="button secondary"
                    href={item.href}
                    key={item.key}
                  >
                    <Icon className="button-icon" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mobile-account">
              <ThemeToggle />
              <form action={signOut}>
                <button className="secondary" type="submit">
                  <LogOutIcon className="button-icon" />
                  <span>Sign out</span>
                </button>
              </form>
              {userEmail ? <p className="sidebar-email">{userEmail}</p> : null}
            </div>
          </div>
        </details>
      </header>

      <aside className="sidebar">
        <SidebarToggleButton />

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.Icon;

            return (
              <Link
                aria-current={active === item.key ? "page" : undefined}
                className="sidebar-link"
                href={item.href}
                key={item.key}
                title={item.label}
              >
                <Icon className="sidebar-icon" />
                <span className="sidebar-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <ThemeToggle />
          <form action={signOut}>
            <button className="secondary" type="submit">
              <LogOutIcon className="button-icon" />
              <span className="sidebar-label">Sign out</span>
            </button>
          </form>
          {userEmail ? <p className="sidebar-email">{userEmail}</p> : null}
        </div>
      </aside>

      <main className="shell app-main">{children}</main>
    </div>
  );
}
