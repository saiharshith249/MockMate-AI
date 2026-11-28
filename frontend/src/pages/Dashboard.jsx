import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import "./Dashboard.css";


function Dashboard() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  // Real user from the Supabase session (ProtectedRoute guarantees
  // a session here, but fall back to "Student" if anything is off).
  const displayName =
    user?.user_metadata?.full_name ||
    (user?.email ? user.email.split("@")[0] : null) ||
    "Student";
  const avatarInitial = (displayName || "S").charAt(0).toUpperCase();

  const [interviews, setInterviews] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);

  // Interview history from the backend. Degrades gracefully: if the
  // endpoint is missing/fails, stats stay "--" and the empty state
  // shows, exactly like before.
  useEffect(() => {
    if (!user?.id) return;
    let mounted = true;
    setHistoryLoading(true);
    api
      .get("/api/interviews", { params: { user_id: user.id } })
      .then((response) => {
        if (!mounted) return;
        const list = response?.data?.interviews;
        setInterviews(Array.isArray(list) ? list : []);
      })
      .catch((error) => {
        console.error("Interview history error:", error);
        if (mounted) setInterviews([]);
      })
      .finally(() => {
        if (mounted) setHistoryLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const handleLogout = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  // Real stats from saved interviews; "--" only when there are none.
  const interviewScores = interviews
    .map((item) => Number(item?.overall_score))
    .filter((score) => !Number.isNaN(score));
  const interviewCount = interviews.length;
  const bestScore =
    interviewScores.length > 0 ? Math.max(...interviewScores) : null;
  const averageScore =
    interviewScores.length > 0
      ? Math.round(
          interviewScores.reduce((sum, score) => sum + score, 0) /
            interviewScores.length
        )
      : null;

  const formatInterviewDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const visibleInterviews = showAllHistory
    ? interviews.slice(0, 20)
    : interviews.slice(0, 5);

  const [resume, setResume] = useState(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeMessage, setResumeMessage] = useState("");
  const [atsScore, setAtsScore] = useState(null);
  const [resumeAnalysis, setResumeAnalysis] = useState("");

  const handleResumeUpload = async (event) => {
    try {
      const file = event.target.files?.[0];

      if (!file) {
        return;
      }

      setResumeMessage("");
      setAtsScore(null);
      setResumeAnalysis("");

      if (file.type !== "application/pdf") {
        setResumeMessage("Please upload a PDF resume.");
        return;
      }

      if (file.size > 6 * 1024 * 1024) {
        setResumeMessage("Resume must be smaller than 6 MB.");
        return;
      }

      setUploadingResume(true);
      setResumeMessage("Uploading resume...");

      // -----------------------------------------
      // 1. Upload PDF to Supabase Storage
      // -----------------------------------------

      const fileName = `${Date.now()}-${file.name}`;

      const { data: storageData, error: storageError } =
        await supabase.storage
          .from("resumes")
          .upload(fileName, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: "application/pdf",
          });

      if (storageError) {
        console.error("Resume storage error:", storageError);
        throw storageError;
      }

      console.log(
        "Resume uploaded to Storage:",
        storageData
      );

      // -----------------------------------------
      // 2. Save resume information to database
      // -----------------------------------------

      const { data: resumeData, error: dbError } =
        await supabase
          .from("resumes")
          .insert({
            user_id: user?.id ?? null,
            file_name: file.name,
            file_path: fileName,
          })
          .select("id")
          .single();

      if (dbError) {
        console.error(
          "Resume database error:",
          dbError
        );

        throw dbError;
      }

      console.log(
        "Resume saved to database:",
        resumeData
      );

      const resumeId = resumeData.id;

      // -----------------------------------------
      // 3. Send resume to FastAPI
      // -----------------------------------------

      setResumeMessage(
        "Resume uploaded. AI is analyzing it..."
      );

      const formData = new FormData();

      formData.append(
        "resume_id",
        resumeId
      );

      formData.append(
        "file",
        file
      );

      const response = await api.post(
        "/api/resume/analyze",
        formData
      );

      console.log(
        "Resume analysis response:",
        response.data
      );

      if (response.data.status !== "success") {
        throw new Error(
          response.data.message ||
            "Resume analysis failed."
        );
      }

      // -----------------------------------------
      // 4. Update dashboard
      // -----------------------------------------

      setResume(file);

      const score = response.data.ats_score;

      console.log(
        "ATS SCORE FROM BACKEND:",
        score
      );

      setAtsScore(score);

      setResumeAnalysis(
        response.data.analysis || ""
      );

      setResumeMessage(
        "Resume analysis completed successfully."
      );

    } catch (error) {
      console.error(
        "Resume processing error:",
        error
      );

      setResumeMessage(
        error.response?.data?.message ||
          error.message ||
          "Failed to process resume."
      );

    } finally {
      setUploadingResume(false);
    }
  };

  // -----------------------------------------
  // Extract analysis sections
  // -----------------------------------------

  const extractSection = (sectionName) => {
    if (!resumeAnalysis) {
      return [];
    }

    const regex = new RegExp(
      `${sectionName}:([\\s\\S]*?)(?=\\n\\n[A-Z][A-Za-z ]+:|\\nAnalysis mode:|$)`,
      "i"
    );

    const match = resumeAnalysis.match(regex);

    if (!match) {
      return [];
    }

    return match[1]
      .split("\n")
      .map((item) =>
        item
          .replace(/^\s*[-•]\s*/, "")
          .trim()
      )
      .filter(Boolean);
  };

  const strengths = extractSection("Strengths");
  const weaknesses = extractSection("Weaknesses");
  const suggestions = extractSection("Suggestions");

  return (
    <div className="dashboard">

      {/* Animated background */}
      <div className="background-orb orb-one"></div>
      <div className="background-orb orb-two"></div>

      {/* Sidebar */}
      <aside className="sidebar">

        <div className="brand">

          <div className="brand-mark">
            M
          </div>

          <div>
            <div className="brand-name">
              MockMate<span> AI</span>
            </div>

            <div className="brand-subtitle">
              INTERVIEW INTELLIGENCE
            </div>
          </div>

        </div>

        <div className="nav-section">

          <p className="nav-title">
            WORKSPACE
          </p>

          <button className="nav-item active">
            <span className="nav-icon">
              ⌂
            </span>

            <span>
              Dashboard
            </span>
          </button>

          <button
            className="nav-item"
            onClick={() => navigate("/resume")}
          >
            <span className="nav-icon">
              ▣
            </span>

            <span>
              My Resume
            </span>
          </button>

          <button
            className="nav-item"
            onClick={() => navigate("/interview-setup")}
          >
            <span className="nav-icon">
              ◉
            </span>

            <span>
              Mock Interview
            </span>
          </button>

          <button className="nav-item">
            <span className="nav-icon">
              ◫
            </span>

            <span>
              Performance
            </span>
          </button>

          <button
            className="nav-item"
            onClick={() => navigate("/jobs")}
          >
            <span className="nav-icon">
              💼
            </span>

            <span>
              Job Recommendations
            </span>
          </button>

        </div>

        <div className="nav-section">

          <p className="nav-title">
            ACCOUNT
          </p>

          <button
            className="nav-item"
            onClick={() => navigate("/settings")}
          >
            <span className="nav-icon">
              ⚙
            </span>

            <span>
              Settings
            </span>
          </button>

          <button className="nav-item">
            <span className="nav-icon">
              ?
            </span>

            <span>
              Help Center
            </span>
          </button>

        </div>

        <div className="sidebar-footer">

          <div className="upgrade-card">

            <div className="upgrade-glow"></div>

            <div className="upgrade-icon">
              ✦
            </div>

            <h4>
              AI Interview Pro
            </h4>

            <p>
              Unlock advanced interview analytics.
            </p>

            <button>
              Explore Pro →
            </button>

          </div>

          <div className="sidebar-user">

            <div className="user-avatar">
              {avatarInitial}
            </div>

            <div>
              <strong>
                {displayName}
              </strong>

              <span>
                {user?.email || "Free account"}
              </span>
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

      {/* Main */}
      <main className="dashboard-main">

        {/* Top header */}
        <header className="topbar">

          <div>

            <p className="eyebrow">
              STUDENT WORKSPACE
            </p>

            <h1>
              Welcome back, <span>{displayName}</span>
            </h1>

            <p className="welcome-text">
              Your next great interview starts here.
            </p>

          </div>

          <div className="topbar-actions">

            <button className="notification-button">
              ♢
              <span></span>
            </button>

            <div className="top-profile">

              <div className="top-avatar">
                {avatarInitial}
              </div>

              <div className="profile-info">

                <strong>
                  {displayName}
                </strong>

                <small>
                  Candidate
                </small>

              </div>

              <span className="chevron">
                ⌄
              </span>

            </div>

          </div>

        </header>

        {/* Hero */}
        <section className="hero">

          <div className="hero-content">

            <div className="hero-badge">

              <span className="pulse-dot"></span>

              AI INTERVIEW ENGINE

            </div>

            <h2>
              Practice like it's
              <br />
              <span>the real interview.</span>
            </h2>

            <p>
              Get realistic interview questions, AI-powered
              feedback, communication analysis and personalized
              insights — all in one focused session.
            </p>

            <div className="hero-actions">

              <button
  className="start-button"
  onClick={() => navigate("/interview-setup")}
>

                <span className="play-icon">
                  ▶
                </span>

                Start Mock Interview

                <span className="arrow">
                  →
                </span>

              </button>

              <button className="learn-button">

                How it works

                <span>
                  ↗
                </span>

              </button>

            </div>

            <div className="hero-meta">

              <div>
                <strong>
                  10
                </strong>

                <span>
                  Questions
                </span>
              </div>

              <div className="meta-divider"></div>

              <div>
                <strong>
                  5
                </strong>

                <span>
                  Minutes
                </span>
              </div>

              <div className="meta-divider"></div>

              <div>
                <strong>
                  AI
                </strong>

                <span>
                  Feedback
                </span>
              </div>

            </div>

          </div>

          {/* AI visual */}
          <div className="ai-visual">

            <div className="orbit orbit-one"></div>

            <div className="orbit orbit-two"></div>

            <div className="ai-core">

              <div className="ai-inner">
                <span>
                  AI
                </span>
              </div>

              <div className="ai-scan"></div>

            </div>

            <div className="floating-card card-top">

              <span className="mini-dot"></span>

              AI Ready

            </div>

            <div className="floating-card card-bottom">

              <strong>
                98%
              </strong>

              <span>
                Interview Match
              </span>

            </div>

          </div>

        </section>

        {/* Stats */}
        <section className="stats">

          {/* Resume ATS */}
          <div className="stat-card">

            <div className="stat-top">

              <div className="stat-icon green">
                ▣
              </div>

              <span className="stat-label">
                RESUME
              </span>

            </div>

            <div className="stat-value">

              {atsScore ?? "--"}

              <span>
                /100
              </span>

            </div>

            <p>
              ATS Compatibility
            </p>

            <div className="progress">

              <div
                style={{
                  width: `${atsScore ?? 0}%`,
                }}
              ></div>

            </div>

          </div>

          {/* Interviews */}
          <div className="stat-card">

            <div className="stat-top">

              <div className="stat-icon purple">
                ◉
              </div>

              <span className="stat-label">
                INTERVIEWS
              </span>

            </div>

            <div className="stat-value">
              {historyLoading ? "…" : interviewCount}
            </div>

            <p>
              Completed sessions
            </p>

            <div className="stat-footer">

              <span>
                {interviewCount > 0
                  ? "Keep practicing"
                  : "Start your first"}
              </span>

              <span>
                →
              </span>

            </div>

          </div>

          {/* Best score */}
          <div className="stat-card">

            <div className="stat-top">

              <div className="stat-icon orange">
                ★
              </div>

              <span className="stat-label">
                BEST SCORE
              </span>

            </div>

            <div className="stat-value">

              {bestScore ?? "--"}

              <span>
                /100
              </span>

            </div>

            <p>
              Personal best
            </p>

            <div className="stat-footer muted">
              {bestScore === null
                ? "Complete an interview"
                : `${interviewCount} interview${interviewCount === 1 ? "" : "s"} completed`}
            </div>

          </div>

          {/* Average */}
          <div className="stat-card">

            <div className="stat-top">

              <div className="stat-icon blue">
                ↗
              </div>

              <span className="stat-label">
                AVERAGE
              </span>

            </div>

            <div className="stat-value">

              {averageScore ?? "--"}

              <span>
                /100
              </span>

            </div>

            <p>
              Overall performance
            </p>

            <div className="stat-footer muted">
              {averageScore === null ? "No data yet" : "Across all interviews"}
            </div>

          </div>

        </section>

        {/* Main cards */}
        <section className="main-grid">

          {/* Resume */}
          <div className="glass-card resume-card">

            <div className="section-heading">

              <div>

                <span className="section-label">
                  RESUME INTELLIGENCE
                </span>

                <h3>
                  Optimize your resume
                </h3>

              </div>

              <div className="status-pill">

                <span></span>

                {atsScore !== null
                  ? "Analyzed"
                  : "Not analyzed"}

              </div>

            </div>

            <div className="resume-empty">

              <div className="resume-icon-wrap">

                <div className="resume-icon">
                  ↑
                </div>

              </div>

              <h4>
                {resume
                  ? resume.name
                  : "Upload your resume"}
              </h4>

              <p>

                {resume
                  ? "Your resume has been uploaded and analyzed by MockMate AI."
                  : "Let MockMate AI analyze your resume, calculate your ATS score and identify areas that can improve your chances."}

              </p>

              <label className="upload-button">

                {uploadingResume
                  ? "Analyzing..."
                  : resume
                    ? "Upload Another Resume"
                    : "Upload Resume"}

                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleResumeUpload}
                  disabled={uploadingResume}
                  style={{
                    display: "none",
                  }}
                />

              </label>

              {resume && (
                <small>
                  {(resume.size / 1024 / 1024).toFixed(2)} MB
                </small>
              )}

              {!resume && (
                <small>
                  PDF · Maximum 6MB
                </small>
              )}

              {resumeMessage && (
                <div
                  style={{
                    marginTop: "16px",
                    padding: "12px 16px",
                    borderRadius: "10px",
                    background:
                      "rgba(155, 92, 255, 0.10)",
                    border:
                      "1px solid rgba(155, 92, 255, 0.25)",
                    color: "#ffffff",
                    fontSize: "14px",
                    lineHeight: "1.5",
                  }}
                >
                  {resumeMessage}
                </div>
              )}

            </div>

          </div>

          {/* Interview */}
          <div className="glass-card interview-card">

            <div className="section-heading">

              <div>

                <span className="section-label">
                  PRACTICE
                </span>

                <h3>
                  Your next interview
                </h3>

              </div>

              <div className="ready-badge">
                ● Ready
              </div>

            </div>

            <div className="interview-details">

              <div className="detail">

                <span>
                  Questions
                </span>

                <strong>
                  10
                </strong>

              </div>

              <div className="detail">

                <span>
                  Duration
                </span>

                <strong>
                  05:00
                </strong>

              </div>

              <div className="detail">

                <span>
                  Difficulty
                </span>

                <strong>
                  Medium
                </strong>

              </div>

              <div className="detail">

                <span>
                  Format
                </span>

                <strong>
                  HR + Technical
                </strong>

              </div>

            </div>

            <div className="interview-tip">

              <div className="tip-icon">
                ✦
              </div>

              <div>

                <strong>
                  AI-powered session
                </strong>

                <p>
                  Questions will adapt to your selected domain.
                </p>

              </div>

            </div>

            <button
  className="practice-button"
  onClick={() => navigate("/interview-setup")}
>

              Start Practice

              <span>
                →
              </span>

            </button>

          </div>

        </section>

        {/* ----------------------------------------- */}
        {/* ATS ANALYSIS */}
        {/* ----------------------------------------- */}

        {atsScore !== null && resumeAnalysis && (
          <section className="glass-card ats-analysis-card">

            <div className="section-heading">

              <div>

                <span className="section-label">
                  AI RESUME ANALYSIS
                </span>

                <h3>
                  Your resume insights
                </h3>

              </div>

              <div className="ats-score-badge">
                {atsScore}/100
              </div>

            </div>

            <div className="ats-analysis-grid">

              {/* Strengths */}
              <div className="analysis-box strengths-box">

                <div className="analysis-title">
                  <span>✓</span>
                  <h4>Strengths</h4>
                </div>

                {strengths.length > 0 ? (
                  <ul>
                    {strengths.map((item, index) => (
                      <li key={index}>
                        {item}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    Strength analysis is available in the AI report.
                  </p>
                )}

              </div>

              {/* Weaknesses */}
              <div className="analysis-box weaknesses-box">

                <div className="analysis-title">
                  <span>!</span>
                  <h4>Weaknesses</h4>
                </div>

                {weaknesses.length > 0 ? (
                  <ul>
                    {weaknesses.map((item, index) => (
                      <li key={index}>
                        {item}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    Weakness analysis is available in the AI report.
                  </p>
                )}

              </div>

              {/* Suggestions */}
              <div className="analysis-box suggestions-box">

                <div className="analysis-title">
                  <span>✦</span>
                  <h4>Suggestions</h4>
                </div>

                {suggestions.length > 0 ? (
                  <ul>
                    {suggestions.map((item, index) => (
                      <li key={index}>
                        {item}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    AI suggestions are available in the report.
                  </p>
                )}

              </div>

            </div>

            {/* Full AI analysis */}
            <details className="full-analysis">

              <summary>
                View full AI analysis
                <span>+</span>
              </summary>

              <pre>
                {resumeAnalysis}
              </pre>

            </details>

          </section>
        )}

        {/* Recent interviews */}
        <section className="glass-card history-card">

          <div className="section-heading">

            <div>

              <span className="section-label">
                PERFORMANCE
              </span>

              <h3>
                Recent interviews
              </h3>

            </div>

            <button
              className="view-button"
              onClick={() => setShowAllHistory((prev) => !prev)}
            >
              {showAllHistory ? "Show less ↑" : "View history →"}
            </button>

          </div>

          {historyLoading ? (
            <div className="history-empty">
              <h4>Loading your interview history…</h4>
            </div>
          ) : interviews.length === 0 ? (
            <div className="history-empty">

              <div className="history-animation">

                <div className="history-ring"></div>

                <span>
                  ◉
                </span>

              </div>

              <h4>
                Your interview history will appear here
              </h4>

              <p>
                Complete your first AI mock interview to start
                tracking your performance over time.
              </p>

              <button
                className="small-start-button"
                onClick={() => navigate("/interview-setup")}
              >
                Take your first interview →
              </button>

            </div>
          ) : (
            <div style={{ padding: "10px 25px 25px" }}>
              {visibleInterviews.map((item, index) => (
                <div
                  key={item?.id ?? index}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "13px 4px",
                    borderBottom:
                      index < visibleInterviews.length - 1
                        ? "1px solid rgba(255,255,255,0.08)"
                        : "none",
                    color: "#ffffff",
                    fontSize: "13px",
                  }}
                >
                  <div>
                    <strong>
                      {item?.domain || "General"}
                    </strong>
                    <span style={{ color: "#817888", marginLeft: "8px" }}>
                      {item?.difficulty || ""}
                    </span>
                    <div
                      style={{
                        color: "#6f6878",
                        fontSize: "11px",
                        marginTop: "3px",
                      }}
                    >
                      {formatInterviewDate(item?.created_at)}
                    </div>
                  </div>
                  <strong style={{ color: "#f0abfc", fontSize: "15px" }}>
                    {Number(item?.overall_score) || 0}/100
                  </strong>
                </div>
              ))}
            </div>
          )}

        </section>

      </main>

    </div>
  );
}

export default Dashboard;