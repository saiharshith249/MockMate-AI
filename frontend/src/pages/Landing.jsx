import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { HERO_IMAGE } from "../assets/heroImage";
import "./Landing.css";

const FEATURES = [
  {
    icon: "◉",
    title: "AI Mock Interviews",
    text: "Face a realistic AI interviewer that asks real questions, listens to your answers and scores you like a hiring panel.",
  },
  {
    icon: "▣",
    title: "Resume ATS Check",
    text: "Upload your resume and get an ATS score with clear strengths, weaknesses and suggestions to make it recruiter-ready.",
  },
  {
    icon: "◫",
    title: "Skill-Gap Analysis",
    text: "See exactly which skills your answers prove — and which ones you still need to build for the roles you want.",
  },
  {
    icon: "💼",
    title: "Career Recommendations",
    text: "Get job roles matched to your interview performance and skills, with a suitability score for each one.",
  },
  {
    icon: "◐",
    title: "Eye Contact & Speech Tracking",
    text: "Real-time feedback on eye contact, confidence and speaking pace while you answer, so your delivery improves too.",
  },
  {
    icon: "✦",
    title: "Reports & History",
    text: "Every interview is saved with a full report — scores, feedback and progress over time, all in one place.",
  },
];

const STEPS = [
  {
    number: "1",
    title: "Create your account",
    text: "Sign up free and upload your resume for an instant ATS check.",
  },
  {
    number: "2",
    title: "Take a mock interview",
    text: "Pick a domain and difficulty, check your camera and mic, and answer the AI interviewer out loud.",
  },
  {
    number: "3",
    title: "Get your report",
    text: "Scores, skill gaps, career matches and job recommendations — ready the moment you finish.",
  },
];

function Landing() {
  const navigate = useNavigate();
  const { session, signOut } = useAuth();

  const primaryAction = () => {
    navigate(session ? "/dashboard" : "/register");
  };

  return (
    <div className="landing-page">
      <div className="landing-orb landing-orb-one" />
      <div className="landing-orb landing-orb-two" />
      <div className="landing-orb landing-orb-three" />

      {/* Top nav */}
      <header className="landing-nav">
        <Link to="/" className="landing-brand">
          <span className="landing-brand-mark">M</span>
          <span className="landing-brand-name">
            MockMate <span>AI</span>
          </span>
        </Link>

        <nav className="landing-nav-links">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
          <a href="#resume">Resume Check</a>
        </nav>

        {/* Signed in: show the account state (email + dashboard +
            log out) instead of Log in / Sign up. Showing both
            "Log in" and "Open Dashboard" at once confused visitors:
            Log in silently bounced straight to the dashboard
            because a session was already active. */}
        <div className="landing-nav-actions">
          {session ? (
            <>
              <span
                className="landing-user-chip"
                title={session.user?.email || ""}
              >
                {session.user?.email || "Signed in"}
              </span>
              <button
                className="landing-btn landing-btn-primary"
                onClick={() => navigate("/dashboard")}
              >
                Open Dashboard →
              </button>
              <button
                className="landing-btn landing-btn-ghost"
                onClick={async () => {
                  await signOut();
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="landing-btn landing-btn-ghost">
                Log in
              </Link>
              <Link
                to="/register"
                className="landing-btn landing-btn-primary"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero */}
      <main>
        <section className="landing-hero">
          <div className="landing-hero-text">
            <span className="landing-eyebrow">
              AI MOCK INTERVIEW PLATFORM
            </span>

            <h1>
              Walk into your next interview{" "}
              <span className="landing-gradient-text">ready.</span>
            </h1>

            <p className="landing-hero-sub">
              MockMate AI interviews you like a real hiring panel — then
              scores your answers, checks your resume, finds your skill
              gaps and matches you with the right roles.
            </p>

            <div className="landing-hero-actions">
              <button
                className="landing-btn landing-btn-primary landing-btn-large"
                onClick={primaryAction}
              >
                Start a free mock interview →
              </button>

              <button
                className="landing-btn landing-btn-outline landing-btn-large"
                onClick={() => navigate(session ? "/resume" : "/register")}
              >
                Check my resume
              </button>
            </div>

            <p className="landing-hero-note">
              Free to start · No card required · Built for students &amp;
              freshers
            </p>
          </div>

          <div className="landing-hero-visual">
            <div className="landing-hero-card">
              <img
                src={HERO_IMAGE}
                alt="AI interviewer"
                className="landing-hero-image"
              />

              {/* Feature labels only — no invented scores. */}
              <div className="landing-float-chip landing-chip-score">
                <span className="landing-chip-label">Resume ATS check</span>
                <strong>Instant score</strong>
              </div>

              <div className="landing-float-chip landing-chip-eye">
                <span className="landing-chip-label">Eye contact</span>
                <strong>Tracked live</strong>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="landing-section">
          <span className="landing-eyebrow">EVERYTHING IN ONE PLACE</span>
          <h2>
            More than a mock interview —{" "}
            <span className="landing-gradient-text">
              a full preparation loop
            </span>
          </h2>
          <p className="landing-section-sub">
            Interview, resume, skills and jobs — connected, so every
            practice round makes the next one sharper.
          </p>

          <div className="landing-features-grid">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="landing-feature-card">
                <div className="landing-feature-icon">{feature.icon}</div>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="landing-section">
          <span className="landing-eyebrow">HOW IT WORKS</span>
          <h2>
            From sign-up to interview-ready in{" "}
            <span className="landing-gradient-text">three steps</span>
          </h2>

          <div className="landing-steps">
            {STEPS.map((step) => (
              <div key={step.number} className="landing-step-card">
                <div className="landing-step-number">{step.number}</div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Resume CTA */}
        <section id="resume" className="landing-resume-band">
          <div>
            <h2>Is your resume ATS-ready?</h2>
            <p>
              Most resumes never reach a human. Upload yours and find out
              your ATS score in seconds — with exactly what to fix.
            </p>
          </div>

          <button
            className="landing-btn landing-btn-light landing-btn-large"
            onClick={() => navigate(session ? "/resume" : "/register")}
          >
            Check my resume →
          </button>
        </section>

        {/* Auth CTA — log in / sign up, always visible */}
        <section className="landing-auth-band">
          <span className="landing-eyebrow">GET STARTED</span>
          <h2>
            Ready to practise?{" "}
            <span className="landing-gradient-text">
              Create your free account.
            </span>
          </h2>
          <p>
            {session ? (
              <>
                You&apos;re signed in as {session.user?.email || "your account"} — pick
                up where you left off.
              </>
            ) : (
              <>
                Sign up in seconds, upload your resume and take your first
                AI mock interview. Already have an account? Log in to
                continue where you left off.
              </>
            )}
          </p>
          <div className="landing-auth-actions">
            {session ? (
              <>
                <button
                  className="landing-btn landing-btn-primary landing-btn-large"
                  onClick={() => navigate("/dashboard")}
                >
                  Open Dashboard →
                </button>
                <button
                  className="landing-btn landing-btn-outline landing-btn-large"
                  onClick={async () => {
                    await signOut();
                  }}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/register"
                  className="landing-btn landing-btn-primary landing-btn-large"
                >
                  Sign up free →
                </Link>
                <Link
                  to="/login"
                  className="landing-btn landing-btn-outline landing-btn-large"
                >
                  Log in
                </Link>
              </>
            )}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="landing-footer">
        <Link to="/" className="landing-brand">
          <span className="landing-brand-mark">M</span>
          <span className="landing-brand-name">
            MockMate <span>AI</span>
          </span>
        </Link>

        <div className="landing-footer-links">
          <Link to="/login">Log in</Link>
          <Link to="/register">Create account</Link>
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
        </div>

        <p className="landing-footer-note">
          Practice interviews with AI. Built for students &amp; freshers.
        </p>
      </footer>
    </div>
  );
}

export default Landing;
