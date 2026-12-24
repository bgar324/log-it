"use client";

import {
  Apple,
  CalendarDays,
  ClipboardList,
  House,
  ArrowLeft,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { createContext, useContext, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { toViewHref } from "@/app/dashboard/dashboard-client.shared";
import type { DashboardView } from "@/app/dashboard/dashboard-types";
import { type PostHogUser, useIdentifyPostHogUser } from "@/app/hooks/use-posthog-user";
import { navStyles } from "./app-nav.styles";
import { useHeaderAvatar } from "./workspace-design-context";

const HOME_TAB = { view: "dashboard", label: "Home", icon: House } as const;
const HISTORY_TAB = { view: "workouts", label: "History", icon: CalendarDays } as const;
const NUTRITION_TAB = { view: "nutrition", label: "Nutrition", icon: Apple } as const;
const SPLIT_TAB = { view: "split", label: "Split", icon: ClipboardList } as const;
const BEN_TABS = [HOME_TAB, HISTORY_TAB, SPLIT_TAB];
const STANDARD_TABS = [HOME_TAB, HISTORY_TAB, NUTRITION_TAB, SPLIT_TAB];

type NavigateHandler = ((view: DashboardView) => void) | undefined;

export type AppNavUser = {
  displayName: string;
  username: string;
  avatarUrl: string | null;
};

const AppNavContext = createContext<{
  user: AppNavUser;
  onNavigate: NavigateHandler;
} | null>(null);

function initialsFor(displayName: string, username: string) {
  const source = displayName.trim() || username.trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}

// Real links retain modified-click behavior; dashboard clicks switch in place.
function viewClickHandler(onNavigate: NavigateHandler, view: DashboardView) {
  return (event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (!onNavigate || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onNavigate(view);
  };
}

function Avatar({ user }: { user: AppNavUser }) {
  const avatar = useHeaderAvatar();
  const embedded = avatar?.url === user.avatarUrl ? avatar.dataUrl : null;
  return user.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- inline private thumbnail; API remains available for a newly changed photo
    <img
      className={navStyles.headerAvatar}
      src={embedded ?? `${user.avatarUrl}${user.avatarUrl.includes("?") ? "&" : "?"}thumbnail=1`}
      width={40}
      height={40}
      fetchPriority="high"
      decoding={embedded ? "sync" : "async"}
      alt=""
    />
  ) : (
    <span className={navStyles.headerAvatarFallback}>{initialsFor(user.displayName, user.username)}</span>
  );
}

export function AppTopBar({ title, accessory, onBack }: { title: string; accessory?: ReactNode; onBack?: () => void }) {
  const nav = useContext(AppNavContext);
  return (
    <header className={navStyles.topBar}>
      <div className={navStyles.utilityRow}>
        <Link href={toViewHref("profile")} prefetch={nav?.onNavigate ? false : undefined} className={navStyles.identityLink} aria-label="Profile" onClick={viewClickHandler(nav?.onNavigate, "profile")}>
          {nav?.user ? <Avatar user={nav.user} /> : <UserRound className={navStyles.utilityIcon} />}
        </Link>
      </div>
      {title !== "Home" || accessory ? (
        <div className={navStyles.titleRow}>
          {onBack ? (
            <button type="button" className={navStyles.titleBack} aria-label={`Back to ${title.toLowerCase()}`} onPointerDown={event => event.preventDefault()} onClick={onBack}>
              <ArrowLeft className={navStyles.utilityIcon} strokeWidth={1.9} />
            </button>
          ) : null}
          <h1 className={navStyles.topBarTitle}>{title}</h1>
          {accessory ? <div className={navStyles.topBarAccessory}>{accessory}</div> : null}
        </div>
      ) : null}
    </header>
  );
}

/** Also used by route-loading screens, with the same capability and destinations. */
export function AppTabBar({ activeView, onNavigate, benEnabled = false }: {
  activeView?: DashboardView | null;
  onNavigate?: (view: DashboardView) => void;
  benEnabled?: boolean;
}) {
  const tabs = benEnabled ? BEN_TABS : STANDARD_TABS;

  return (
    <nav className={navStyles.tabBar} data-app-nav="tabbar" aria-label="Primary">
      {tabs.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.view}
            href={toViewHref(item.view)}
            prefetch={onNavigate ? false : undefined}
            className={navStyles.tabItem}
            data-active={activeView === item.view}
            aria-current={activeView === item.view ? "page" : undefined}
            aria-label={item.label}
            onClick={viewClickHandler(onNavigate, item.view)}
          >
            {item.view === "dashboard" && activeView === item.view ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" className={navStyles.tabIcon}>
                <path
                  fill="currentColor"
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M2 10a3 3 0 0 1 1-2.3l7-6a3 3 0 0 1 4 0l7 6a3 3 0 0 1 1 2.3v9a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z M9 22v-8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v8z"
                />
              </svg>
            ) : <Icon className={navStyles.tabIcon} strokeWidth={1.9} aria-hidden="true" />}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ user, analyticsUser, activeView, onNavigate, benEnabled = false, children }: {
  user: AppNavUser;
  analyticsUser?: PostHogUser;
  activeView?: DashboardView | null;
  onNavigate?: (view: DashboardView) => void;
  benEnabled?: boolean;
  children: ReactNode;
}) {
  useIdentifyPostHogUser(analyticsUser);
  return (
    <AppNavContext.Provider value={{ user, onNavigate }}>
      <div className={navStyles.stage} data-training-design="true">
        {children}
        <AppTabBar activeView={activeView} onNavigate={onNavigate} benEnabled={benEnabled} />
      </div>
    </AppNavContext.Provider>
  );
}
