import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import "./InterviewSetup.css";

// Step 1 of 3: pick a domain and difficulty. The whole setup fits
// on one screen (no scrolling at desktop size) — domain chips,
// difficulty pills, a summary strip and Start.
function InterviewSetup() {
  const navigate = useNavigate();

  const [domain, setDomain] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");
  const [error, setError] = useState("");

  const domains = [
    "Java",
    "Python",
    "JavaScript",
    "React.js",
    "Full Stack Development",
    "Data Science",
    "AI / Machine Learning",
    "SQL",
  ];

  const domainIcon = (item) =>
    ({
      Java: "☕",
      Python: "🐍",
      JavaScript: "JS",
      "React.js": "⚛",
      "Full Stack Development": "⌘",
      "Data Science": "◈",
      "AI / Machine Learning": "✦",
      SQL: "▤",
    })[item] || "◉";

  const handleStartInterview = () => {
    if (!domain) {
      setError("Please select your interview domain.");
      return;
    }

    const interviewConfig = {
      domain,
      difficulty,
      questions: 10,
      duration: 5,
      format: "HR + Technical",
    };

    navigate("/interview-check", {
      state: interviewConfig,
    });
  };

  return (
    <AppLayout
      active="interview"
      title="Configure your interview"
      subtitle="Step 1 of 3 — pick a domain and difficulty. The AI generates your questions from there."
    >
      <div className="setup-compact">
        {/* Domain */}
        <section className="setup-block">
          <div className="setup-block-head">
            <span className="setup-step-num">01</span>
            <div>
              <h2>Choose your domain</h2>
              <p>Select the area you want to be interviewed on.</p>
            </div>
          </div>

          <div className="domain-grid compact">
            {domains.map((item) => (
              <button
                key={item}
                type="button"
                className={`domain-option ${
                  domain === item ? "selected" : ""
                }`}
                onClick={() => {
                  setDomain(item);
                  setError("");
                }}
                aria-pressed={domain === item}
              >
                <span className="domain-icon">{domainIcon(item)}</span>
                <span className="domain-name">{item}</span>
                <span className="domain-check">
                  {domain === item ? "✓" : ""}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Difficulty + summary + start, one row */}
        <section className="setup-bottom-row">
          <div className="setup-block setup-difficulty-block">
            <div className="setup-block-head">
              <span className="setup-step-num">02</span>
              <div>
                <h2>Choose difficulty</h2>
                <p>Questions will be generated at this level.</p>
              </div>
            </div>

            <div className="difficulty-grid compact">
              {["Easy", "Medium", "Hard"].map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`difficulty-option ${
                    difficulty === level ? "selected" : ""
                  }`}
                  onClick={() => setDifficulty(level)}
                  aria-pressed={difficulty === level}
                >
                  <span className="difficulty-radio">
                    {difficulty === level ? "●" : "○"}
                  </span>
                  <div>
                    <strong>{level}</strong>
                    <small>
                      {level === "Easy" && "Fundamental concepts"}
                      {level === "Medium" && "Interview-ready questions"}
                      {level === "Hard" && "Advanced problem solving"}
                    </small>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="setup-start-card">
            <div className="setup-session-strip">
              <div>
                <small>QUESTIONS</small>
                <strong>10</strong>
              </div>
              <div>
                <small>DURATION</small>
                <strong>5 min</strong>
              </div>
              <div>
                <small>FORMAT</small>
                <strong>HR + Technical</strong>
              </div>
            </div>

            <div className="setup-summary-line">
              <span className="summary-dot" />
              <div>
                <small>READY TO START</small>
                <strong>{domain || "Select a domain"}</strong>
              </div>
            </div>

            {error && (
              <p className="setup-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="button"
              className="start-interview-button"
              onClick={handleStartInterview}
            >
              Start Interview <span>→</span>
            </button>

            <p className="setup-footnote">
              Next: a quick camera &amp; mic check, then the interview.
            </p>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}

export default InterviewSetup;
