import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import "./Dashboard.css";
import "./JobRecommendations.css";

// Same 8 domains as InterviewSetup, so the backend's skill taxonomy
// (which normalises these names) is used consistently.
const DOMAINS = [
  "Java",
  "Python",
  "JavaScript",
  "React.js",
  "Full Stack Development",
  "Data Science",
  "AI / Machine Learning",
  "SQL",
];

function JobRecommendations() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const displayName =
    user?.user_metadata?.full_name ||
    (user?.email ? user.email.split("@")[0] : null) ||
    "Student";
  const avatarInitial = (displayName || "S").charAt(0).toUpperCase();

  const [domain, setDomain] = useState("Python");
  const [resume, setResume] = useState(null);
  const [resumeChecked, setResumeChecked] = useState(false);
  const [latestInterview, setLatestInterview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogout = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  // Latest resume (for personalised recommendations) and latest
  // interview (to pre-select its domain). Both degrade gracefully.
  // The resume lookup is raced against a 4s timeout so a slow
  // Supabase never leaves the page empty — recommendations load
  // immediately from the domain alone and refresh once the resume
  // arrives.
  useEffect(() => {
    if (!user?.id) return;
    let mounted = true;
    const timeout = (ms) =>
      new Promise((resolve) => setTimeout(() => resolve(null), ms));

    (async () => {
      try {
        const query = supabase
          .from("resumes")
          .select("file_name, extracted_text, ats_score")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        const { data, error: resumeError } = await Promise.race([
          query,
          timeout(4000).then(() => {
            throw new Error("Resume lookup timed out");
          }),
        ]);
        if (!mounted) return;
        if (resumeError) throw resumeError;
        if (data) setResume(data);
      } catch (resumeError) {
        // created_at may not exist on older rows — retry without it.
        try {
          const { data } = await Promise.race([
            supabase
              .from("resumes")
              .select("file_name, extracted_text, ats_score")
              .eq("user_id", user.id)
              .limit(1)
              .maybeSingle(),
            timeout(4000).then(() => {
              throw new Error("Resume lookup timed out");
            }),
          ]);
          if (mounted && data) setResume(data);
        } catch (fallbackError) {
          console.error("Resume lookup error:", fallbackError);
        }
      } finally {
        if (mounted) setResumeChecked(true);
      }
    })();

    api
      .get("/api/interviews", { params: { user_id: user.id } })
      .then((response) => {
        const list = response?.data?.interviews;
        if (mounted && Array.isArray(list) && list.length > 0) {
          const latest = list[0];
          setLatestInterview(latest);
          if (latest?.domain) setDomain(latest.domain);
        }
      })
      .catch((interviewError) => {
        console.error("Interview history error:", interviewError);
      });

    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const loadRecommendations = useCallback(
    async (selectedDomain, resumeText) => {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.post("/api/analysis/skills", {
          resume_text: resumeText || "",
          domain: selectedDomain,
        });
        if (data?.status === "error") {
          throw new Error(data.message || "Analysis failed");
        }
        setResult(data);
      } catch (loadError) {
        console.error("Job recommendations error:", loadError);
        setError(
          "Could not load recommendations right now. Check the backend is running and try again."
        );
        setResult(null);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Load immediately on mount (domain alone), then again once the
  // resume check finished (so the call uses the resume text), and
  // whenever the domain changes — e.g. when the latest interview's
  // domain is picked up.
  useEffect(() => {
    if (!user?.id) return;
    loadRecommendations(domain, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (!resumeChecked) return;
    loadRecommendations(domain, resume?.extracted_text || "");
  }, [resumeChecked, domain, resume, loadRecommendations]);

  const handleDomain = (selectedDomain) => {
    setDomain(selectedDomain);
  };

  const matchedSkills = (career) =>
    (career.required_skills || []).filter(
      (skill) => !(career.missing_skills || []).includes(skill)
    );

  const totalRequired =
    (result?.skills_found?.length || 0) + (result?.missing?.length || 0);

  return (
    <div className="dashboard jobs-page">
      {/* Sidebar — same as Dashboard, with Job Recommendations active */}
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

          <button className="nav-item active">
            <span className="nav-icon">💼</span>
            <span>Job Recommendations</span>
          </button>
        </div>

        <div className="nav-section">
          <p className="nav-title">ACCOUNT</p>

          <button
            className="nav-item"
            onClick={() => navigate("/settings")}
          >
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

      <main className="jobs-main">
        <header className="jobs-header">
          <div>
            <p className="jobs-eyebrow">CAREER MATCHING</p>
            <h1>Job recommendations</h1>
            <p>
              Roles that match your skills, based on your resume and
              interview history.
            </p>
          </div>
          <button
            type="button"
            className="jobs-back"
            onClick={() => navigate("/dashboard")}
          >
            ← Dashboard
          </button>
        </header>

        {/* Context: what the recommendations are based on */}
        <section className="jobs-context">
          <div className="jobs-context-card">
            <small>YOUR RESUME</small>
            {resume ? (
              <>
                <strong>{resume.file_name}</strong>
                <span>
                  ATS score{" "}
                  {resume.ats_score === null || resume.ats_score === undefined
                    ? "—"
                    : resume.ats_score}
                </span>
              </>
            ) : (
              <>
                <strong>No resume uploaded yet</strong>
                <span>
                  Upload one from the Dashboard for personalised matches.
                </span>
              </>
            )}
          </div>

          <div className="jobs-context-card">
            <small>LATEST INTERVIEW</small>
            {latestInterview ? (
              <>
                <strong>
                  {latestInterview.domain} · {latestInterview.difficulty}
                </strong>
                <span>
                  Score{" "}
                  {latestInterview.overall_score === null ||
                  latestInterview.overall_score === undefined
                    ? "—"
                    : `${latestInterview.overall_score} / 100`}
                </span>
              </>
            ) : (
              <>
                <strong>No interviews yet</strong>
                <span>
                  Take a mock interview to sharpen your matches.
                </span>
              </>
            )}
          </div>

          <div className="jobs-context-card">
            <small>SKILL COVERAGE · {domain.toUpperCase()}</small>
            {result ? (
              <>
                <strong>{result.coverage_pct}%</strong>
                <span>
                  {result.skills_found.length} of {totalRequired} required
                  skills found
                </span>
              </>
            ) : (
              <>
                <strong>—</strong>
                <span>Loading…</span>
              </>
            )}
          </div>
        </section>

        {/* Domain picker */}
        <section className="jobs-domains">
          <p>Choose a domain</p>
          <div className="jobs-domain-chips">
            {DOMAINS.map((item) => (
              <button
                key={item}
                type="button"
                className={`jobs-domain-chip ${
                  domain === item ? "selected" : ""
                }`}
                onClick={() => handleDomain(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </section>

        {loading && <p className="jobs-status">Finding roles for you…</p>}

        {error && (
          <div className="jobs-error">
            <span>{error}</span>
            <button
              type="button"
              onClick={() =>
                loadRecommendations(domain, resume?.extracted_text || "")
              }
            >
              Retry
            </button>
          </div>
        )}

        {result && !resume && !loading && (
          <p className="jobs-note">
            No resume detected, so these matches are based on the domain
            alone — upload a resume on the Dashboard and they will be
            personalised to your skills.
          </p>
        )}

        {/* Career cards */}
        <section className="jobs-grid">
          {(result?.careers || []).map((career) => (
            <article key={career.role} className="job-card">
              <div className="job-card-top">
                <div>
                  <h2>{career.role}</h2>
                  <p>{career.description}</p>
                </div>
                <div className="job-suitability">
                  <strong>{career.suitability}%</strong>
                  <small>match</small>
                  <div className="job-bar">
                    <span style={{ width: `${career.suitability}%` }} />
                  </div>
                </div>
              </div>

              <div className="job-skills">
                <div>
                  <small>YOUR MATCHED SKILLS</small>
                  <div className="job-chips">
                    {matchedSkills(career).length > 0 ? (
                      matchedSkills(career).map((skill) => (
                        <span key={skill} className="job-chip matched">
                          ✓ {skill}
                        </span>
                      ))
                    ) : (
                      <span className="job-chip none">
                        None yet — see skills to learn
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <small>SKILLS TO LEARN</small>
                  <div className="job-chips">
                    {(career.missing_skills || []).map((skill) => (
                      <span key={skill} className="job-chip missing">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </section>

        <p className="jobs-footnote">
          Suitability is a transparent skill-coverage rule: the share of
          this role&apos;s required skills found in your resume. It is not
          an AI ranking.
        </p>
      </main>
    </div>
  );
}

export default JobRecommendations;
