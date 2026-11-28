import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import AppLayout from "../components/AppLayout";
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
  const { user } = useAuth();

  const [domain, setDomain] = useState("Python");
  const [resume, setResume] = useState(null);
  const [resumeChecked, setResumeChecked] = useState(false);
  const [latestInterview, setLatestInterview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
    <AppLayout
      active="jobs"
      title="Job recommendations"
      subtitle="Roles that match your skills, based on your resume and interview history."
    >
      <main className="jobs-main">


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
    </AppLayout>
  );
}

export default JobRecommendations;
