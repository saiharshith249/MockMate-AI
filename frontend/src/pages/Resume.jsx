import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import api from "../services/api";
import "./Resume.css";

// ATS score ring: colour by score band.
function ScoreRing({ score }) {
  const size = 148;
  const stroke = 11;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeScore = Math.max(0, Math.min(100, score ?? 0));
  const offset = circumference - (safeScore / 100) * circumference;

  const colour =
    safeScore >= 80
      ? "#22c55e"
      : safeScore >= 60
        ? "#f59e0b"
        : "#ef4444";

  const verdict =
    safeScore >= 80
      ? "Strong — recruiter-ready"
      : safeScore >= 60
        ? "Good — a few fixes will lift it"
        : "Needs work — see the fixes below";

  return (
    <div className="resume-ring-wrap">
      <svg width={size} height={size} className="resume-ring">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colour}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>

      <div className="resume-ring-centre">
        <strong style={{ color: colour }}>{safeScore}</strong>
        <span>ATS score</span>
      </div>

      <p className="resume-verdict">{verdict}</p>
    </div>
  );
}

function Resume() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const fileInputRef = useRef(null);

  const [resume, setResume] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeMessage, setResumeMessage] = useState("");
  const [atsScore, setAtsScore] = useState(null);
  const [resumeAnalysis, setResumeAnalysis] = useState("");
  const [pastResumes, setPastResumes] = useState([]);
  const [selectedPastId, setSelectedPastId] = useState(null);

  const loadPastResumes = useCallback(async () => {
    if (!user?.id) {
      return;
    }

    const { data, error } = await supabase
      .from("resumes")
      .select("id, file_name, ats_score, ai_suggestions, analysis_status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) {
      console.error("Past resumes error:", error);
      return;
    }

    setPastResumes(data || []);
  }, [user?.id]);

  useEffect(() => {
    loadPastResumes();
  }, [loadPastResumes]);

  const handleResumeUpload = async (file) => {
    if (!file) {
      return;
    }

    setResumeMessage("");
    setAtsScore(null);
    setResumeAnalysis("");
    setSelectedPastId(null);

    if (file.type !== "application/pdf") {
      setResumeMessage("Please upload a PDF resume.");
      return;
    }

    if (file.size > 6 * 1024 * 1024) {
      setResumeMessage("Resume must be smaller than 6 MB.");
      return;
    }

    try {
      setUploadingResume(true);
      setResumeMessage("Uploading resume...");

      // 1. Upload PDF to Supabase Storage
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

      console.log("Resume uploaded to Storage:", storageData);

      // 2. Save resume information to database
      const { data: resumeData, error: dbError } = await supabase
        .from("resumes")
        .insert({
          user_id: user?.id ?? null,
          file_name: file.name,
          file_path: fileName,
        })
        .select("id")
        .single();

      if (dbError) {
        console.error("Resume database error:", dbError);
        throw dbError;
      }

      const resumeId = resumeData.id;

      // 3. Send resume to FastAPI
      setResumeMessage("Resume uploaded. AI is analyzing it...");

      const formData = new FormData();
      formData.append("resume_id", resumeId);
      formData.append("file", file);

      const response = await api.post("/api/resume/analyze", formData);

      if (response.data.status !== "success") {
        throw new Error(
          response.data.message || "Resume analysis failed."
        );
      }

      // 4. Update the page
      setResume(file);
      setAtsScore(response.data.ats_score);
      setResumeAnalysis(response.data.analysis || "");
      setResumeMessage("Resume analysis completed successfully.");
      loadPastResumes();
    } catch (error) {
      console.error("Resume processing error:", error);
      setResumeMessage(
        error.response?.data?.message ||
          error.message ||
          "Failed to process resume."
      );
    } finally {
      setUploadingResume(false);
    }
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      handleResumeUpload(file);
    }
  };

  const openPastResume = (item) => {
    setSelectedPastId(item.id);
    setResume({ name: item.file_name });
    setAtsScore(item.ats_score);
    setResumeAnalysis(item.ai_suggestions || "");
    setResumeMessage(
      item.ai_suggestions
        ? `Showing the saved analysis for ${item.file_name}.`
        : `No saved analysis for ${item.file_name} yet — upload it again to analyze.`
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Extract analysis sections (same format as the dashboard).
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
      .map((item) => item.replace(/^\s*[-•]\s*/, "").trim())
      .filter(Boolean);
  };

  const strengths = extractSection("Strengths");
  const weaknesses = extractSection("Weaknesses");
  const suggestions = extractSection("Suggestions");

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <div className="resume-page">
      <div className="resume-orb resume-orb-one" />
      <div className="resume-orb resume-orb-two" />

      {/* Top bar */}
      <header className="resume-topbar">
        <button
          className="resume-brand"
          onClick={() => navigate("/dashboard")}
        >
          <span className="resume-brand-mark">M</span>
          <span className="resume-brand-name">
            MockMate <span>AI</span>
          </span>
        </button>

        <nav className="resume-topnav">
          <button onClick={() => navigate("/dashboard")}>Dashboard</button>
          <button onClick={() => navigate("/interview-setup")}>
            Mock Interview
          </button>
          <button onClick={() => navigate("/jobs")}>
            Job Recommendations
          </button>
          <button onClick={() => navigate("/settings")}>Settings</button>
        </nav>

        <button className="resume-signout" onClick={handleSignOut}>
          Sign out
        </button>
      </header>

      <main className="resume-main">
        {/* Intro */}
        <section className="resume-intro">
          <span className="resume-eyebrow">RESUME ATS CHECK</span>
          <h1>
            Is your resume{" "}
            <span className="resume-gradient-text">ATS-ready?</span>
          </h1>
          <p>
            Upload your resume and get an ATS score with clear strengths,
            weaknesses and fixes — so it reaches a human, not a filter.
          </p>
        </section>

        {/* Upload + result */}
        <div className="resume-grid">
          <section className="resume-card">
            <h2>Upload your resume</h2>
            <p className="resume-card-sub">
              PDF only, up to 6 MB. Your file is stored privately and used
              only for your analysis.
            </p>

            <div
              className={`resume-dropzone ${dragOver ? "drag-over" : ""} ${
                uploadingResume ? "busy" : ""
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => !uploadingResume && fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !uploadingResume) {
                  fileInputRef.current?.click();
                }
              }}
            >
              <div className="resume-drop-icon">⇪</div>
              <strong>
                {uploadingResume
                  ? "Analyzing your resume..."
                  : dragOver
                    ? "Drop your resume here"
                    : "Drag & drop your PDF here"}
              </strong>
              <span>or click to browse files</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                hidden
                onChange={(e) => handleResumeUpload(e.target.files?.[0])}
              />
            </div>

            {resume && (
              <p className="resume-file-line">
                📄 {resume.name || resume.file_name}
              </p>
            )}

            {resumeMessage && (
              <p className="resume-message" role="status">
                {resumeMessage}
              </p>
            )}

            {uploadingResume && (
              <div className="resume-progress">
                <div className="resume-progress-bar" />
              </div>
            )}
          </section>

          <section className="resume-card resume-result-card">
            <h2>Your ATS score</h2>

            {atsScore === null ? (
              <div className="resume-empty-result">
                <div className="resume-empty-ring">–</div>
                <p>
                  Upload a resume to see your score here, with strengths,
                  weaknesses and suggestions.
                </p>
              </div>
            ) : (
              <ScoreRing score={atsScore} />
            )}
          </section>
        </div>

        {/* Analysis sections */}
        {(strengths.length > 0 ||
          weaknesses.length > 0 ||
          suggestions.length > 0) && (
          <div className="resume-analysis-grid">
            {strengths.length > 0 && (
              <section className="resume-card resume-analysis-card">
                <h3>
                  <span className="resume-section-dot dot-green" />
                  Strengths
                </h3>
                <ul>
                  {strengths.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </section>
            )}

            {weaknesses.length > 0 && (
              <section className="resume-card resume-analysis-card">
                <h3>
                  <span className="resume-section-dot dot-red" />
                  Weaknesses
                </h3>
                <ul>
                  {weaknesses.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </section>
            )}

            {suggestions.length > 0 && (
              <section className="resume-card resume-analysis-card">
                <h3>
                  <span className="resume-section-dot dot-amber" />
                  Suggestions
                </h3>
                <ul>
                  {suggestions.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {/* Past uploads */}
        <section className="resume-card resume-history">
          <h2>Your uploads</h2>

          {pastResumes.length === 0 ? (
            <p className="resume-card-sub">
              No resumes uploaded yet. Your uploads and their scores will
              show up here.
            </p>
          ) : (
            <ul className="resume-history-list">
              {pastResumes.map((item) => (
                <li key={item.id}>
                  <button
                    className={`resume-history-item ${
                      selectedPastId === item.id ? "selected" : ""
                    }`}
                    onClick={() => openPastResume(item)}
                  >
                    <span className="resume-history-icon">📄</span>
                    <span className="resume-history-name">
                      {item.file_name}
                    </span>
                    <span className="resume-history-date">
                      {new Date(item.created_at).toLocaleDateString(
                        "en-IN",
                        { day: "numeric", month: "short", year: "numeric" }
                      )}
                    </span>
                    <span
                      className={`resume-history-score ${
                        item.ats_score === null ? "no-score" : ""
                      }`}
                    >
                      {item.ats_score === null
                        ? "No score"
                        : `ATS ${item.ats_score}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

export default Resume;
