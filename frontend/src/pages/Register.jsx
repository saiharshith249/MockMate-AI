import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import "./Login.css";

function Register() {
  const navigate = useNavigate();
  const { session } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Already logged in: go straight to the dashboard.
  useEffect(() => {
    if (session) {
      navigate("/dashboard", { replace: true });
    }
  }, [session, navigate]);

  const handleRegister = async (e) => {
    e.preventDefault();

    setMessage("");

    if (!fullName || !email || !password || !confirmPassword) {
      setMessage("Please fill in all fields.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    if (password.length < 6) {
      setMessage("Password must be at least 6 characters.");
      return;
    }

    try {
      setLoading(true);

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      if (!data.user) {
        setMessage("Registration failed. Please try again.");
        return;
      }

      // If Supabase created a session immediately (email confirmation
      // off), go to the dashboard. Otherwise the account needs email
      // verification first — say so and point at the login page.
      if (data.session) {
        navigate("/dashboard", { replace: true });
        return;
      }

      setMessage(
        "Account created successfully! Check your email to verify your account, then log in."
      );

      setFullName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
    } catch (error) {
      console.error("Registration error:", error);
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
            Your interview prep starts{" "}
            <span className="auth-gradient-text">here.</span>
          </h1>

          <p>
            Create a free account and get your first AI mock interview,
            resume ATS check and career matches in minutes.
          </p>

          <ul className="auth-points">
            <li>
              <span className="auth-point-check">✓</span>
              Free to start — no card required
            </li>
            <li>
              <span className="auth-point-check">✓</span>
              AI mock interviews with voice &amp; eye-contact tracking
            </li>
            <li>
              <span className="auth-point-check">✓</span>
              Resume ATS score with clear fixes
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

          <h2>Create your account</h2>
          <p className="auth-form-sub">
            Free forever for your first interviews.
          </p>

          <form onSubmit={handleRegister} className="auth-form">
            <label className="auth-field">
              <span>Full name</span>
              <input
                type="text"
                placeholder="Enter your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
              />
            </label>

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
                placeholder="Create a password (min. 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
            </label>

            <label className="auth-field">
              <span>Confirm password</span>
              <input
                type="password"
                placeholder="Confirm your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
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
              {loading ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default Register;
