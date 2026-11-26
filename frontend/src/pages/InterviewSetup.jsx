import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./InterviewSetup.css";


function InterviewSetup() {
    const navigate = useNavigate();

  const [domain, setDomain] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");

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

  const handleStartInterview = () => {
  if (!domain) {
    alert("Please select your interview domain.");
    return;
  }

  const interviewConfig = {
    domain,
    difficulty,
    questions: 10,
    duration: 5,
    format: "HR + Technical",
  };

  console.log(
    "Interview configuration:",
    interviewConfig
  );

  navigate("/interview-check", {
    state: interviewConfig,
  });
};

  return (
    <div className="interview-setup">

      <div className="setup-background setup-orb-one"></div>
      <div className="setup-background setup-orb-two"></div>

      <main className="setup-container">

        {/* Header */}

        <div className="setup-header">

          <div className="setup-brand">
            <div className="setup-brand-mark">
              M
            </div>

            <div>
              <div className="setup-brand-name">
                MockMate<span> AI</span>
              </div>

              <div className="setup-brand-subtitle">
                INTERVIEW INTELLIGENCE
              </div>
            </div>
          </div>

          <div className="setup-step">
            STEP 01
            <span>OF 03</span>
          </div>

        </div>

        {/* Main heading */}

        <section className="setup-intro">

          <div className="setup-badge">
            <span></span>
            AI MOCK INTERVIEW
          </div>

          <h1>
            Configure your
            <br />
            <span>interview session.</span>
          </h1>

          <p>
            Tell MockMate what you want to practice.
            Our AI will generate a personalized interview
            based on your selected domain.
          </p>

        </section>

        {/* Configuration */}

        <section className="setup-card">

          {/* Domain */}

          <div className="setup-section">

            <div className="setup-section-header">

              <div>
                <span className="setup-label">
                  01
                </span>

                <div>
                  <h2>
                    Choose your domain
                  </h2>

                  <p>
                    Select the area you want to be interviewed on.
                  </p>
                </div>
              </div>

            </div>

            <div className="domain-grid">

              {domains.map((item) => (
                <button
                  key={item}
                  className={`domain-option ${
                    domain === item
                      ? "selected"
                      : ""
                  }`}
                  onClick={() => setDomain(item)}
                >
                  <span className="domain-icon">
                    {item === "Java" && "☕"}
                    {item === "Python" && "🐍"}
                    {item === "JavaScript" && "JS"}
                    {item === "React.js" && "⚛"}
                    {item === "Full Stack Development" && "⌘"}
                    {item === "Data Science" && "◈"}
                    {item === "AI / Machine Learning" && "✦"}
                    {item === "SQL" && "▤"}
                  </span>

                  <span>
                    {item}
                  </span>

                  <span className="domain-check">
                    {domain === item ? "✓" : ""}
                  </span>

                </button>
              ))}

            </div>

          </div>

          {/* Difficulty */}

          <div className="setup-section">

            <div className="setup-section-header">

              <div>
                <span className="setup-label">
                  02
                </span>

                <div>
                  <h2>
                    Choose difficulty
                  </h2>

                  <p>
                    Questions will be generated at this level.
                  </p>
                </div>
              </div>

            </div>

            <div className="difficulty-grid">

              {["Easy", "Medium", "Hard"].map(
                (level) => (
                  <button
                    key={level}
                    className={`difficulty-option ${
                      difficulty === level
                        ? "selected"
                        : ""
                    }`}
                    onClick={() =>
                      setDifficulty(level)
                    }
                  >

                    <span className="difficulty-radio">
                      {difficulty === level
                        ? "●"
                        : "○"}
                    </span>

                    <div>
                      <strong>
                        {level}
                      </strong>

                      <small>
                        {level === "Easy" &&
                          "Fundamental concepts"}

                        {level === "Medium" &&
                          "Interview-ready questions"}

                        {level === "Hard" &&
                          "Advanced problem solving"}
                      </small>
                    </div>

                  </button>
                )
              )}

            </div>

          </div>

          {/* Session details */}

          <div className="setup-section">

            <div className="setup-section-header">

              <div>
                <span className="setup-label">
                  03
                </span>

                <div>
                  <h2>
                    Session details
                  </h2>

                  <p>
                    Your interview configuration.
                  </p>
                </div>
              </div>

            </div>

            <div className="session-grid">

              <div className="session-item">

                <span className="session-icon">
                  ?
                </span>

                <div>
                  <small>
                    QUESTIONS
                  </small>

                  <strong>
                    10
                  </strong>
                </div>

              </div>

              <div className="session-item">

                <span className="session-icon">
                  ◷
                </span>

                <div>
                  <small>
                    DURATION
                  </small>

                  <strong>
                    5 min
                  </strong>
                </div>

              </div>

              <div className="session-item">

                <span className="session-icon">
                  ◉
                </span>

                <div>
                  <small>
                    FORMAT
                  </small>

                  <strong>
                    HR + Technical
                  </strong>
                </div>

              </div>

            </div>

          </div>

          {/* Summary */}

          <div className="setup-summary">

            <div>

              <span className="summary-dot"></span>

              <div>
                <small>
                  READY TO START
                </small>

                <strong>
                  {domain || "Select a domain"}
                </strong>
              </div>

            </div>

            <button
              className="start-interview-button"
              onClick={handleStartInterview}
            >
              Start Interview
              <span>
                →
              </span>
            </button>

          </div>

        </section>

        <p className="setup-footer">
          MockMate AI uses your selected domain to
          generate personalized interview questions.
        </p>

      </main>

    </div>
  );
}

export default InterviewSetup;