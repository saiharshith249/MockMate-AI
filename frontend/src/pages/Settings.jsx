import { useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useTheme } from "../lib/theme";
import "./Dashboard.css";
import "./Settings.css";

function Settings() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { theme, setTheme } = useTheme();

  const displayName =
    user?.user_metadata?.full_name ||
    (user?.email ? user.email.split("@")[0] : null) ||
    "Student";
  const avatarInitial = (displayName || "S").charAt(0).toUpperCase();

  const handleLogout = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <div className="dashboard settings-page">
      {/* Sidebar — same as Dashboard, with Settings active */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">M</div>
          <div>
            <div className="brand-name">
              MockMate<span> AI</span>
            </div>
            <div className="brand-subtitle">INTERVIEW INTELLIGENCE</div>
          </div>
        </div>

        <div className="nav-section">
          <p className="nav-title">WORKSPACE</p>

          <button className="nav-item" onClick={() => navigate("/dashboard")}>
            <span className="nav-icon">⌂</span>
            <span>Dashboard</span>
          </button>

          <button className="nav-item">
            <span className="nav-icon">▣</span>
            <span>My Resume</span>
          </button>

          <button
            className="nav-item"
            onClick={() => navigate("/interview-setup")}
          >
            <span className="nav-icon">◉</span>
            <span>Mock Interview</span>
          </button>

          <button className="nav-item">
            <span className="nav-icon">◫</span>
            <span>Performance</span>
          </button>

          <button className="nav-item" onClick={() => navigate("/jobs")}>
            <span className="nav-icon">💼</span>
            <span>Job Recommendations</span>
          </button>
        </div>

        <div className="nav-section">
          <p className="nav-title">ACCOUNT</p>

          <button className="nav-item active">
            <span className="nav-icon">⚙</span>
            <span>Settings</span>
          </button>

          <button className="nav-item">
            <span className="nav-icon">?</span>
            <span>Help Center</span>
          </button>
        </div>

        <div className="sidebar-footer">
          <div className="upgrade-card">
            <div className="upgrade-glow"></div>
            <div className="upgrade-icon">✦</div>
            <h4>AI Interview Pro</h4>
            <p>Unlock advanced interview analytics.</p>
            <button>Explore Pro →</button>
          </div>

          <div className="sidebar-user">
            <div className="user-avatar">{avatarInitial}</div>
            <div>
              <strong>{displayName}</strong>
              <span>{user?.email || "Free account"}</span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              style={{
                marginLeft: "auto",
                border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: "8px",
                background: "transparent",
                color: "#ffffff",
                fontSize: "11px",
                fontWeight: 700,
                padding: "6px 10px",
                cursor: "pointer",
              }}
            >
              Logout
            </button>
          </div>
        </div>
      </aside>

      <main className="settings-main">
        <header className="settings-header">
          <div>
            <p className="settings-eyebrow">ACCOUNT</p>
            <h1>Settings</h1>
            <p>Your account and how MockMate looks.</p>
          </div>
          <button
            type="button"
            className="settings-back"
            onClick={() => navigate("/dashboard")}
          >
            ← Dashboard
          </button>
        </header>

        {/* Appearance / theme */}
        <section className="settings-card">
          <h2>Appearance</h2>
          <p className="settings-card-sub">
            Choose how MockMate looks. It applies everywhere at once and
            is remembered on this device.
          </p>

          <div className="theme-options">
            <button
              type="button"
              className={`theme-option ${
                theme === "dark" ? "selected" : ""
              }`}
              onClick={() => setTheme("dark")}
              aria-pressed={theme === "dark"}
            >
              <span className="theme-preview theme-preview-dark">
                <span className="theme-preview-bar" />
                <span className="theme-preview-line" />
                <span className="theme-preview-line short" />
                <span className="theme-preview-dot" />
              </span>
              <span className="theme-option-text">
                <strong>Dark</strong>
                <small>The present MockMate look</small>
              </span>
              {theme === "dark" && (
                <span className="theme-current">Current</span>
              )}
            </button>

            <button
              type="button"
              className={`theme-option ${
                theme === "light" ? "selected" : ""
              }`}
              onClick={() => setTheme("light")}
              aria-pressed={theme === "light"}
            >
              <span className="theme-preview theme-preview-light">
                <span className="theme-preview-bar" />
                <span className="theme-preview-line" />
                <span className="theme-preview-line short" />
                <span className="theme-preview-dot" />
              </span>
              <span className="theme-option-text">
                <strong>Light</strong>
                <small>Whole app in a white theme</small>
              </span>
              {theme === "light" && (
                <span className="theme-current">Current</span>
              )}
            </button>
          </div>
        </section>

        {/* Account */}
        <section className="settings-card">
          <h2>Account</h2>
          <p className="settings-card-sub">
            Signed in with this account.
          </p>
          <div className="settings-account">
            <div className="settings-avatar">{avatarInitial}</div>
            <div>
              <strong>{displayName}</strong>
              <span>{user?.email || "Free account"}</span>
            </div>
            <button
              type="button"
              className="settings-logout"
              onClick={handleLogout}
            >
              Log out
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

export default Settings;
