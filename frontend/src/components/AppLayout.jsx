import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import NotificationsBell from "./NotificationsBell";
import "./AppLayout.css";

// ONE shared shell for every protected page, so navigation,
// logout, notifications and "back to Dashboard" behave exactly
// the same everywhere. Pages keep their own content and logic;
// only their duplicated sidebars/topbars are gone.
//
// variant="default": full sidebar + top bar.
// variant="room": slim icon rail, no top bar (interview room,
// which keeps its own header with the timer and End button).

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: "⌂", to: "/dashboard" },
  {
    key: "interview",
    label: "Mock Interview",
    icon: "◉",
    to: "/interview-setup",
  },
  { key: "resume", label: "My Resume", icon: "▣", to: "/resume" },
  {
    key: "performance",
    label: "Performance",
    icon: "◫",
    to: "/performance",
  },
  { key: "jobs", label: "Job Recommendations", icon: "💼", to: "/jobs" },
];

function AppLayout({
  active,
  title,
  subtitle,
  children,
  variant = "default",
  hideBack = false,
  backTo = "/dashboard",
  backLabel = "← Dashboard",
}) {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const displayName =
    user?.user_metadata?.full_name ||
    (user?.email ? user.email.split("@")[0] : null) ||
    "Student";
  const avatarInitial = (displayName || "S").charAt(0).toUpperCase();

  const handleLogout = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const go = (to) => {
    setSidebarOpen(false);
    setBellOpen(false);
    navigate(to);
  };

  const navButton = (item) => (
    <button
      key={item.key}
      type="button"
      className={`app-nav-item ${active === item.key ? "active" : ""}`}
      onClick={() => go(item.to)}
      aria-current={active === item.key ? "page" : undefined}
    >
      <span className="app-nav-icon">{item.icon}</span>
      <span className="app-nav-label">{item.label}</span>
    </button>
  );

  if (variant === "room") {
    return (
      <div className="app-layout app-layout-room">
        <nav className="app-rail" aria-label="Main navigation">
          <button
            type="button"
            className="app-rail-brand"
            onClick={() => go("/dashboard")}
            title="MockMate AI — Dashboard"
          >
            M
          </button>
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`app-rail-item ${
                active === item.key ? "active" : ""
              }`}
              onClick={() => go(item.to)}
              title={item.label}
              aria-label={item.label}
            >
              {item.icon}
            </button>
          ))}
          <div className="app-rail-spacer" />
          <button
            type="button"
            className="app-rail-item"
            onClick={() => go("/settings")}
            title="Settings"
            aria-label="Settings"
          >
            ⚙
          </button>
          <button
            type="button"
            className="app-rail-item app-rail-logout"
            onClick={handleLogout}
            title="Log out"
            aria-label="Log out"
          >
            ⎋
          </button>
        </nav>
        <div className="app-layout-body">
          <main className="app-layout-main app-layout-main-room page-fade-in">
            {children}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      <div
        className={`app-sidebar-scrim ${
          sidebarOpen ? "visible" : ""
        }`}
        onClick={() => setSidebarOpen(false)}
      />
      <aside
        className={`app-sidebar ${sidebarOpen ? "open" : ""}`}
        aria-label="Main navigation"
      >
        <button
          type="button"
          className="app-brand"
          onClick={() => go("/dashboard")}
        >
          <span className="app-brand-mark">M</span>
          <span className="app-brand-text">
            <span className="app-brand-name">
              MockMate <span>AI</span>
            </span>
            <span className="app-brand-sub">INTERVIEW INTELLIGENCE</span>
          </span>
        </button>

        <nav className="app-nav">
          <p className="app-nav-title">WORKSPACE</p>
          {NAV_ITEMS.map(navButton)}

          <p className="app-nav-title">ACCOUNT</p>
          <button
            type="button"
            className="app-nav-item"
            onClick={() => {
              setSidebarOpen(false);
              setBellOpen(true);
            }}
          >
            <span className="app-nav-icon">🔔</span>
            <span className="app-nav-label">Notifications</span>
            {unreadCount > 0 && (
              <span className="app-nav-count">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            className={`app-nav-item ${
              active === "settings" ? "active" : ""
            }`}
            onClick={() => go("/settings")}
          >
            <span className="app-nav-icon">⚙</span>
            <span className="app-nav-label">Settings</span>
          </button>
        </nav>

        <div className="app-sidebar-footer">
          <div className="app-user-card">
            <span className="app-user-avatar">{avatarInitial}</span>
            <span className="app-user-info">
              <strong>{displayName}</strong>
              <small>{user?.email || "Free account"}</small>
            </span>
            <button
              type="button"
              className="app-logout-btn"
              onClick={handleLogout}
              title="Log out"
            >
              Logout
            </button>
          </div>
        </div>
      </aside>

      <div className="app-layout-body">
        <header className="app-topbar">
          <button
            type="button"
            className="app-menu-btn"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label="Open menu"
          >
            ☰
          </button>

          {!hideBack && (
            <button
              type="button"
              className="app-back-btn"
              onClick={() => go(backTo)}
            >
              {backLabel}
            </button>
          )}

          <div className="app-topbar-title">
            {title && <h1>{title}</h1>}
            {subtitle && <p>{subtitle}</p>}
          </div>

          <div className="app-topbar-actions">
            <NotificationsBell
              open={bellOpen}
              onToggle={() => setBellOpen((prev) => !prev)}
              onOpened={() => setUnreadCount(0)}
              onUnreadChange={setUnreadCount}
            />
            <button
              type="button"
              className="app-user-chip"
              onClick={() => go("/settings")}
              title="Account settings"
            >
              <span className="app-user-avatar small">{avatarInitial}</span>
              <span>{displayName}</span>
            </button>
          </div>
        </header>

        <main className="app-layout-main page-fade-in">{children}</main>
      </div>
    </div>
  );
}

export default AppLayout;
