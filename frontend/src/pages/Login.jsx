import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import "./Login.css";

function Login() {
  const navigate = useNavigate();
  const { session, signOut } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // NOTE: a signed-in visitor is NOT silently bounced to the
  // dashboard any more — the form below shows an "already signed
  // in" card instead, so Log in never looks broken.

  const handleLogin = async (e) => {
    e.preventDefault();

    setMessage("");

    if (!email || !password) {
      setMessage("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        console.error("Login error:", error);
        setMessage(error.message || "Login failed. Please try again.");
        return;
      }

      if (data?.session) {
        navigate("/dashboard", { replace: true });
      } else {
        setMessage("Login successful! Redirecting…");
        navigate("/dashboard", { replace: true });
      }
    } catch (error) {
      console.error("Login error:", error);
      setMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-orb auth-orb-one" />
      <div className="auth-orb auth-orb-two" />

      {/* Brand panel */}
      <aside className="auth-brand-panel">
        <Link to="/" className="auth-brand">
          <span className="auth-brand-mark">M</span>
          <span className="auth-brand-name">
            MockMate <span>AI</span>
          </span>
        </Link>

        <div className="auth-brand-copy">
          <h1>
            Practice interviews with AI.{" "}
            <span className="auth-gradient-text">Walk in ready.</span>
          </h1>

          <p>
            Real interview questions, honest AI scoring, resume checks and
            career matches — all in one place.
          </p>

          <ul className="auth-points">
            <li>
              <span className="auth-point-check">✓</span>
              AI mock interviews with voice &amp; eye-contact tracking
            </li>
            <li>
              <span className="auth-point-check">✓</span>
              Resume ATS score with clear fixes
            </li>
            <li>
              <span className="auth-point-check">✓</span>
              Skill gaps &amp; job recommendations after every interview
            </li>
          </ul>
        </div>

        <p className="auth-brand-foot">
          Built for students &amp; freshers.
        </p>
      </aside>

      {/* Form panel */}
      <main className="auth-form-panel">
        <div className="auth-form-card">
          <Link to="/" className="auth-back-link">
            ← Back to home
          </Link>

          <h2>Welcome back</h2>
          <p className="auth-form-sub">
            Log in to continue your interview prep.
          </p>

          {session ? (
            <>
              <p className="auth-message" role="status">
                You&apos;re already signed in as{" "}
                {session.user?.email || "your account"}.
              </p>

              <button
                type="button"
                className="auth-submit"
                onClick={() => navigate("/dashboard")}
              >
                Continue to dashboard
              </button>

              <p className="auth-switch">
                Want a different account?{" "}
                <button
                  type="button"
                  className="auth-link-button"
                  onClick={async () => {
                    await signOut();
                  }}
                >
                  Log out
                </button>
              </p>
            </>
          ) : (
            <>
            <form onSubmit={handleLogin} className="auth-form">
            <label className="auth-field">
              <span>Email</span>
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </label>

            <label className="auth-field">
              <span>Password</span>
              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </label>

            {message && (
              <p className="auth-message" role="alert">
                {message}
              </p>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading ? "Logging in..." : "Log in"}
            </button>
            </form>

            <p className="auth-switch">
              New to MockMate AI?{" "}
              <Link to="/register">Create an account</Link>
            </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default Login;
