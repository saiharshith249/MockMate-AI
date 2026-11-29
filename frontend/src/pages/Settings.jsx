import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { useTheme } from "../lib/theme";
import AppLayout from "../components/AppLayout";
import { readPrefs, savePrefs } from "../lib/notifications";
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
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

  // --- Profile name (editable, saved to Supabase user metadata) ---
  const [nameInput, setNameInput] = useState(displayName);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameMessage, setNameMessage] = useState("");

  useEffect(() => {
    setNameInput(displayName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const saveName = async () => {
    const next = nameInput.trim();
    if (!next) {
      setNameMessage("Please enter a name.");
      return;
    }
    setNameSaving(true);
    setNameMessage("");
    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: next },
      });
      if (error) throw error;
      setNameMessage("Name saved.");
    } catch (error) {
      console.error("Save name error:", error);
      setNameMessage("Could not save the name. Please try again.");
    } finally {
      setNameSaving(false);
    }
  };

  // --- Change password ---
  // Supabase has no "change password with old password" call, so
  // the current password is verified by signing in with it first.
  // A wrong current password stops here and nothing is changed.
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState("");

  const changePassword = async () => {
    if (!oldPassword || !newPassword || !confirmPassword) {
      setPwMessage("Please fill in all three fields.");
      return;
    }
    if (newPassword.length < 6) {
      setPwMessage("The new password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMessage("The new passwords do not match.");
      return;
    }
    if (newPassword === oldPassword) {
      setPwMessage(
        "The new password must be different from the current one."
      );
      return;
    }
    if (!user?.email) {
      setPwMessage(
        "Could not verify your account. Please sign in again."
      );
      return;
    }
    setPwSaving(true);
    setPwMessage("");
    try {
      const { error: checkError } =
        await supabase.auth.signInWithPassword({
          email: user.email,
          password: oldPassword,
        });
      if (checkError) {
        setPwMessage("The current password you entered is incorrect.");
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateError) throw updateError;
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwMessage("Password changed. You stay signed in.");
    } catch (error) {
      console.error("Change password error:", error);
      setPwMessage("Could not change the password. Please try again.");
    } finally {
      setPwSaving(false);
    }
  };

  // --- Notification preferences (stored on this device, read by
  // the notifications bell in the top bar) ---
  const [prefs, setPrefs] = useState(readPrefs);

  const togglePref = (key) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    savePrefs(next);
  };

  // --- Your data ---
  const [dataBusy, setDataBusy] = useState(false);
  const [dataMessage, setDataMessage] = useState("");

  const downloadMyData = async () => {
    setDataBusy(true);
    setDataMessage("");
    try {
      const [interviewsRes, resumesRes] = await Promise.all([
        api.get("/api/interviews", { params: { user_id: user?.id } }),
        supabase
          .from("resumes")
          .select("id, file_name, ats_score, analysis_status, created_at")
          .eq("user_id", user?.id)
          .order("created_at", { ascending: false }),
      ]);
      const payload = {
        exported_at: new Date().toISOString(),
        user: { email: user?.email, full_name: displayName },
        interviews: interviewsRes?.data?.interviews || [],
        resumes: resumesRes?.data || [],
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "mockmate-my-data.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setDataMessage("Your data was downloaded.");
    } catch (error) {
      console.error("Download data error:", error);
      setDataMessage("Could not download your data. Please try again.");
    } finally {
      setDataBusy(false);
    }
  };

  const signOutEverywhere = async () => {
    try {
      await supabase.auth.signOut({ scope: "global" });
    } catch (error) {
      console.error("Sign out everywhere error:", error);
    }
    await signOut();
    navigate("/login", { replace: true });
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <AppLayout
      active="settings"
      title="Settings"
      subtitle="Your account and how MockMate looks."
    >
      <main className="settings-main">
        {/* Profile */}
        <section className="settings-card">
          <h2>Profile</h2>
          <p className="settings-card-sub">
            This is the name shown across MockMate.
          </p>

          <div className="settings-profile">
            <div className="settings-avatar">{avatarInitial}</div>
            <label className="settings-field">
              <span>Display name</span>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={60}
              />
            </label>
            <button
              type="button"
              className="settings-save"
              onClick={saveName}
              disabled={nameSaving}
            >
              {nameSaving ? "Saving…" : "Save name"}
            </button>
          </div>
          {nameMessage && (
            <p className="settings-note" role="status">
              {nameMessage}
            </p>
          )}

          <div className="settings-meta">
            <div>
              <small>EMAIL</small>
              <strong>{user?.email || "—"}</strong>
            </div>
            <div>
              <small>MEMBER SINCE</small>
              <strong>{memberSince || "—"}</strong>
            </div>
          </div>
        </section>

        {/* Change password */}
        <section className="settings-card">
          <h2>Change password</h2>
          <p className="settings-card-sub">
            Enter your current password, then choose a new one. You stay
            signed in.
          </p>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              maxWidth: 420,
            }}
          >
            <label className="settings-field">
              <span>Current password</span>
              <input
                type="password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                autoComplete="current-password"
              />
            </label>
            <label className="settings-field">
              <span>New password</span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
            </label>
            <label className="settings-field">
              <span>Confirm new password</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
            </label>
            <div>
              <button
                type="button"
                className="settings-save"
                onClick={changePassword}
                disabled={pwSaving}
              >
                {pwSaving ? "Changing…" : "Change password"}
              </button>
            </div>
          </div>
          {pwMessage && (
            <p className="settings-note" role="status">
              {pwMessage}
            </p>
          )}
        </section>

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

        {/* Notifications */}
        <section className="settings-card">
          <h2>Notifications</h2>
          <p className="settings-card-sub">
            Choose what shows up in the notification bell. Saved on this
            device.
          </p>

          <div className="settings-toggle-row">
            <div>
              <strong>Interview results</strong>
              <p>When an interview is completed and scored.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.interviews}
              aria-label="Interview result notifications"
              className={`settings-toggle ${
                prefs.interviews ? "on" : ""
              }`}
              onClick={() => togglePref("interviews")}
            >
              <span />
            </button>
          </div>

          <div className="settings-toggle-row">
            <div>
              <strong>Resume analysis</strong>
              <p>When a resume upload finishes with an ATS score.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.resume}
              aria-label="Resume analysis notifications"
              className={`settings-toggle ${prefs.resume ? "on" : ""}`}
              onClick={() => togglePref("resume")}
            >
              <span />
            </button>
          </div>
        </section>

        {/* Your data */}
        <section className="settings-card">
          <h2>Your data</h2>
          <p className="settings-card-sub">
            Export what MockMate has saved for you, or sign out of every
            device at once.
          </p>

          <div className="settings-action-row">
            <div>
              <strong>Download my data</strong>
              <p>Your interviews and resume records as a JSON file.</p>
            </div>
            <button
              type="button"
              className="settings-action-btn"
              onClick={downloadMyData}
              disabled={dataBusy}
            >
              {dataBusy ? "Preparing…" : "Download"}
            </button>
          </div>

          <div className="settings-action-row">
            <div>
              <strong>Sign out of all devices</strong>
              <p>Ends your session on this device and everywhere else.</p>
            </div>
            <button
              type="button"
              className="settings-action-btn"
              onClick={signOutEverywhere}
            >
              Sign out everywhere
            </button>
          </div>

          {dataMessage && (
            <p className="settings-note" role="status">
              {dataMessage}
            </p>
          )}
        </section>

        {/* Account */}
        <section className="settings-card">
          <h2>Account</h2>
          <p className="settings-card-sub">Signed in with this account.</p>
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
    </AppLayout>
  );
}

export default Settings;
