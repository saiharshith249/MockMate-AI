import { useLocation, useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import "./InterviewReport.css";

function InterviewReport() {
  const location = useLocation();
  const navigate = useNavigate();

  const report = location.state?.report;

  if (!report) {
    return (
      <AppLayout
        active="performance"
        title="Interview Report"
        subtitle="Your performance breakdown for the last interview."
      >
        <div className="report-page">
          <div className="report-empty">
            <h1>No Interview Report Found</h1>
            <p>Please complete an interview first.</p>

            <button onClick={() => navigate("/dashboard")}>
              Go to Dashboard
            </button>
          </div>
        </div>
      </AppLayout>
    );
  }

  const evaluations = Array.isArray(report.evaluations)
    ? report.evaluations
    : [];

  const answers = Array.isArray(report.answers)
    ? report.answers
    : [];

  /* =========================
     OPTIONAL DATA (from the interview room / backend)
     Everything here is optional: the report renders exactly as
     before when none of it is present.
  ========================= */

  const asArray = (value) =>
    Array.isArray(value) ? value : value == null ? [] : [value];

  const pick = (obj, keys) => {
    if (!obj || typeof obj !== "object") return undefined;
    for (const key of keys) {
      if (obj[key] !== undefined && obj[key] !== null) return obj[key];
    }
    return undefined;
  };

  const meta = report.meta || {};
  const reportDate = meta.date || report.date || report.created_at;
  const reportDomain = meta.domain || report.domain;
  const reportDifficulty = meta.difficulty || report.difficulty;
  const displayDate = (() => {
    const date = reportDate ? new Date(reportDate) : new Date();
    if (Number.isNaN(date.getTime())) return String(reportDate || "");
    return date.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  })();

  // Skill gap: { skills_found, skills_missing, coverage } — key names
  // may vary, so accept the common aliases.
  const skillGap = report.skill_gap || report.skillGap || null;
  const skillsFound = asArray(
    pick(skillGap, ["skills_found", "found", "skills_covered", "covered"])
  );
  const skillsMissing = asArray(
    pick(skillGap, ["skills_missing", "missing", "gaps", "skills_to_improve"])
  );
  const skillCoverage = pick(skillGap, [
    "coverage",
    "coverage_pct",
    "coverage_percent",
    "skill_coverage",
  ]);
  const coveragePct =
    skillCoverage !== undefined
      ? Math.round(Number(skillCoverage))
      : skillsFound.length + skillsMissing.length > 0
        ? Math.round(
            (skillsFound.length /
              (skillsFound.length + skillsMissing.length)) *
              100
          )
        : null;

  // Career recommendations: [{ role, suitability, missing_skills }]
  const careers = asArray(
    report.careers ||
      report.career_recommendations ||
      report.recommendations
  ).filter(Boolean);

  // Speech + NLP per evaluation (ev.speech / ev.nlp, or flat fields).
  const speechOf = (evaluation) =>
    evaluation?.speech || evaluation?.speech_analysis || evaluation || {};
  const nlpOf = (evaluation) =>
    evaluation?.nlp || evaluation?.nlp_analysis || evaluation || {};

  // Category scores are 0-10, but the evaluator sometimes returns
  // 0-100 values (e.g. 82.5) — that is how "82.5/10" appeared in
  // the report cards. Anything above 10 is on the 0-100 scale and
  // is divided by 10; the result is one decimal, clamped to 0-10.
  // These two helpers MUST stay above their first use (the
  // averages below): they are const arrow functions, so using
  // them earlier throws "Cannot access before initialization"
  // and the whole report renders blank.
  const toTen = (value) => {
    const score = Number(value);

    if (Number.isNaN(score)) {
      return 0;
    }

    const normalized = score > 10 ? score / 10 : score;

    return Math.max(0, Math.min(10, Math.round(normalized * 10) / 10));
  };

  const toTenOrNull = (value) =>
    value === null || value === undefined ? null : toTen(value);

  const avgNumber = (getValue) => {
    const values = evaluations
      .map(getValue)
      .map(Number)
      .filter((value) => Number.isFinite(value));
    if (values.length === 0) return null;
    return Math.round(
      (values.reduce((sum, value) => sum + value, 0) / values.length) * 10
    ) / 10;
  };

  const avgWpm = avgNumber((ev) =>
    pick(speechOf(ev), ["words_per_minute", "wpm", "speaking_rate"])
  );
  const avgFluency = toTenOrNull(
    avgNumber((ev) => pick(speechOf(ev), ["fluency", "fluency_score"]))
  );
  const avgFillers = avgNumber((ev) =>
    pick(speechOf(ev), ["fillers", "filler_words", "filler_count"])
  );
  const avgSimilarity = toTenOrNull(
    avgNumber((ev) =>
      pick(nlpOf(ev), ["similarity", "semantic_similarity", "similarity_score"])
    )
  );
  const hasSpeechData =
    avgWpm !== null || avgFluency !== null || avgFillers !== null;
  const hasNlpData = avgSimilarity !== null;

  /* =========================
     DOWNLOAD REPORT (.md)
  ========================= */

  const downloadReport = () => {
    const lines = [
      "# MockMate AI — Interview Report",
      "",
      `Date: ${displayDate}`,
      reportDomain ? `Domain: ${reportDomain}` : null,
      reportDifficulty ? `Difficulty: ${reportDifficulty}` : null,
      "",
      `Overall Score: ${overallScore}/100 (${performanceLevel})`,
      "",
      "## Performance Breakdown",
      `- Technical Correctness: ${technicalScore}/10`,
      `- Relevance: ${relevanceScore}/10`,
      `- Completeness: ${completenessScore}/10`,
      `- Communication: ${communicationScore}/10`,
      `- Eye Contact: ${averageEyeContact}%`,
      "",
      "## Strengths",
      ...strengths.map((item) => `- ${item}`),
      "",
      "## Areas to Improve",
      ...improvements.map((item) => `- ${item}`),
      "",
    ];
    if (skillGap) {
      lines.push(
        "## Skill-Gap Report",
        coveragePct !== null ? `Skill coverage: ${coveragePct}%` : null,
        skillsFound.length
          ? `Skills demonstrated: ${skillsFound.join(", ")}`
          : null,
        skillsMissing.length
          ? `Skills to improve: ${skillsMissing.join(", ")}`
          : null,
        ""
      );
    }
    if (careers.length > 0) {
      lines.push("## Career Recommendations");
      careers.forEach((career) => {
        if (typeof career === "string") {
          lines.push(`- ${career}`);
        } else {
          const role =
            career.role || career.title || career.name || "Role";
          const suitability = pick(career, [
            "suitability",
            "suitability_score",
            "score",
          ]);
          lines.push(
            `- ${role}${suitability !== undefined ? ` — suitability ${suitability}%` : ""}`
          );
          const missing = asArray(
            pick(career, ["missing_skills", "missing", "skills_missing"])
          );
          if (missing.length) lines.push(`  Missing skills: ${missing.join(", ")}`);
        }
      });
      lines.push("");
    }
    evaluations.forEach((evaluation, index) => {
      const answerData = answers[index];
      lines.push(
        `## Question ${index + 1}`,
        getQuestion(evaluation, answerData, index),
        "",
        `Score: ${evaluation?.overall_score || 0}/100`,
        `Your answer: ${getStudentAnswer(answerData)}`,
        evaluation?.suggestion
          ? `AI feedback: ${evaluation.suggestion}`
          : null,
        ""
      );
    });
    const text = lines.filter((line) => line !== null).join("\n");
    const blob = new Blob([text], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mockmate-interview-report-${new Date()
      .toISOString()
      .slice(0, 10)}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  /* =========================
     SCORE HELPERS
  ========================= */

  const getScore = (value) => {
    const score = Number(value);

    if (Number.isNaN(score)) {
      return 0;
    }

    return Math.max(0, Math.min(100, score));
  };

  const average = (key) => {
    if (evaluations.length === 0) {
      return 0;
    }

    const total = evaluations.reduce((sum, item) => {
      return sum + toTen(item?.[key]);
    }, 0);

    return Math.round((total / evaluations.length) * 10) / 10;
  };

  const overallScore =
    evaluations.length > 0
      ? Math.round(
          evaluations.reduce((sum, item) => {
            return sum + getScore(item?.overall_score);
          }, 0) / evaluations.length
        )
      : 0;

  const technicalScore = average("technical_correctness");
  const relevanceScore = average("relevance");
  const completenessScore = average("completeness");
  const communicationScore = average("communication");

  const averageEyeContact =
    evaluations.length > 0
      ? Math.round(
          evaluations.reduce((sum, item) => {
            return sum + Number(item?.eye_contact || 0);
          }, 0) / evaluations.length
        )
      : 0;

  /* =========================
     PERFORMANCE LEVEL
  ========================= */

  const getPerformanceLevel = (score) => {
    if (score >= 85) return "Excellent";
    if (score >= 70) return "Good";
    if (score >= 50) return "Needs Improvement";

    return "Needs More Practice";
  };

  const performanceLevel = getPerformanceLevel(overallScore);

  /* =========================
     FEEDBACK GENERATOR
  ========================= */

  const strengths = [];
  const improvements = [];

  if (technicalScore >= 7) {
    strengths.push(
      "You demonstrated a good understanding of the technical concepts covered in the interview."
    );
  } else {
    improvements.push(
      "Strengthen your technical fundamentals and revise the core concepts related to your selected domain."
    );
  }

  if (relevanceScore >= 7) {
    strengths.push(
      "Your answers generally stayed relevant to the questions asked."
    );
  } else {
    improvements.push(
      "Focus on answering the exact question first before adding additional information."
    );
  }

  if (completenessScore >= 7) {
    strengths.push(
      "Your answers covered the important points reasonably well."
    );
  } else {
    improvements.push(
      "Make your answers more complete by explaining the concept, giving an example, and mentioning the practical use when appropriate."
    );
  }

  if (communicationScore >= 7) {
    strengths.push(
      "Your communication was reasonably clear and understandable."
    );
  } else {
    improvements.push(
      "Improve answer structure by speaking clearly, using shorter sentences, and organizing your response into clear points."
    );
  }

  if (averageEyeContact >= 70) {
    strengths.push(
      "Your approximate eye-contact measurement was consistent during the interview."
    );
  } else {
    improvements.push(
      "Try to maintain more consistent eye contact with the camera while answering."
    );
  }

  if (strengths.length === 0) {
    strengths.push(
      "You completed the interview and provided answers that can be used as a baseline for improvement."
    );
  }

  if (improvements.length === 0) {
    improvements.push(
      "Continue practicing interview questions and focus on making your answers more precise and example-driven."
    );
  }

  /* =========================
     QUESTION RESULT
  ========================= */

  const getQuestion = (evaluation, answerData, index) => {
    return (
      evaluation?.question ||
      answerData?.question ||
      `Question ${index + 1}`
    );
  };

  const getStudentAnswer = (answerData) => {
    return (
      answerData?.answer ||
      answerData?.transcript ||
      answerData?.response ||
      "No answer provided."
    );
  };

  return (
    <AppLayout
      active="performance"
      title="Interview Report"
      subtitle="Review your performance and understand what to improve."
    >
      <div className="report-page">
        <div className="report-container">

        {/* =========================
            HEADER
        ========================= */}

        <div className="report-header">
          <div>
            <p className="report-label">
              INTERVIEW COMPLETED
            </p>

            <h1>Interview Report</h1>

            <p>
              Review your performance and understand what you
              should improve for your next interview.
            </p>

            <div className="report-meta">
              <span>{displayDate}</span>
              {reportDomain && <span>{reportDomain}</span>}
              {reportDifficulty && <span>{reportDifficulty}</span>}
            </div>
          </div>

          <div className="report-header-actions">
            <button
              className="secondary-btn report-tool-btn"
              onClick={() => window.print()}
            >
              Print
            </button>

            <button
              className="secondary-btn report-tool-btn"
              onClick={downloadReport}
            >
              Download report
            </button>

          </div>
        </div>

        {/* =========================
            OVERALL SCORE
        ========================= */}

        <div className="overall-card">

          <div className="overall-info">
            <p className="card-label">
              OVERALL SCORE
            </p>

            <div className="score-row">
              <span className="big-score">
                {overallScore}
              </span>

              <span className="score-total">
                /100
              </span>
            </div>

            <h3 className="performance-level">
              {performanceLevel}
            </h3>

            <p className="score-description">
              Your overall score is calculated from the
              performance of your evaluated answers.
            </p>
          </div>

          <div
            className="score-circle"
            style={{
              "--score": `${overallScore * 3.6}deg`,
            }}
          >
            <span>{overallScore}</span>
          </div>
        </div>

        {/* =========================
            SKILL-GAP REPORT (optional)
        ========================= */}

        {skillGap && (
          <div className="section">
            <h2>Skill-Gap Report</h2>

            <div className="skill-gap-card">
              {coveragePct !== null && (
                <div className="skill-coverage">
                  <strong>{coveragePct}%</strong>
                  <span>skill coverage</span>
                  <div className="progress">
                    <div style={{ width: `${coveragePct}%` }} />
                  </div>
                </div>
              )}

              <div className="skill-lists">
                {skillsFound.length > 0 && (
                  <div>
                    <h3>Skills demonstrated</h3>
                    <div className="skill-chips">
                      {skillsFound.map((skill, index) => (
                        <span className="skill-chip found" key={index}>
                          {String(skill)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {skillsMissing.length > 0 && (
                  <div>
                    <h3>Skills to improve</h3>
                    <div className="skill-chips">
                      {skillsMissing.map((skill, index) => (
                        <span className="skill-chip missing" key={index}>
                          {String(skill)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {skillsFound.length === 0 &&
                  skillsMissing.length === 0 && (
                    <p>
                      No skill breakdown was provided for this
                      interview.
                    </p>
                  )}
              </div>
            </div>
          </div>
        )}

        {/* =========================
            CAREER RECOMMENDATIONS (optional)
        ========================= */}

        {careers.length > 0 && (
          <div className="section">
            <h2>Career / Job Role Recommendations</h2>

            <div className="careers-grid">
              {careers.map((career, index) => {
                if (typeof career === "string") {
                  return (
                    <div className="career-card" key={index}>
                      <h3>{career}</h3>
                    </div>
                  );
                }
                const role =
                  career.role || career.title || career.name || "Role";
                const suitability = pick(career, [
                  "suitability",
                  "suitability_score",
                  "score",
                ]);
                const missing = asArray(
                  pick(career, [
                    "missing_skills",
                    "missing",
                    "skills_missing",
                  ])
                );
                return (
                  <div className="career-card" key={index}>
                    <h3>{role}</h3>
                    {suitability !== undefined && (
                      <p className="career-suitability">
                        Suitability: <strong>{suitability}%</strong>
                      </p>
                    )}
                    {missing.length > 0 && (
                      <p>
                        Missing skills: {missing.join(", ")}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* =========================
            PERFORMANCE BREAKDOWN
        ========================= */}

        <div className="section">
          <h2>Performance Breakdown</h2>

          <div className="metrics-grid">

            <div className="metric-card">
              <span>
                Technical Correctness
              </span>

              <strong>
                {technicalScore}/10
              </strong>

              <div className="progress">
                <div
                  style={{
                    width: `${technicalScore * 10}%`,
                  }}
                />
              </div>
            </div>

            <div className="metric-card">
              <span>
                Relevance
              </span>

              <strong>
                {relevanceScore}/10
              </strong>

              <div className="progress">
                <div
                  style={{
                    width: `${relevanceScore * 10}%`,
                  }}
                />
              </div>
            </div>

            <div className="metric-card">
              <span>
                Completeness
              </span>

              <strong>
                {completenessScore}/10
              </strong>

              <div className="progress">
                <div
                  style={{
                    width: `${completenessScore * 10}%`,
                  }}
                />
              </div>
            </div>

            <div className="metric-card">
              <span>
                Communication
              </span>

              <strong>
                {communicationScore}/10
              </strong>

              <div className="progress">
                <div
                  style={{
                    width: `${communicationScore * 10}%`,
                  }}
                />
              </div>
            </div>

          </div>
        </div>

        {/* =========================
            ACTIONABLE FEEDBACK
        ========================= */}

        <div className="section actionable-section">

          <div className="section-heading">
            <div>
              <p className="report-label">
                ACTIONABLE FEEDBACK
              </p>

              <h2>
                What should you improve?
              </h2>

              <p>
                Based on your interview performance, here are
                the main areas to focus on before your next attempt.
              </p>
            </div>
          </div>

          <div className="feedback-grid">

            {/* STRENGTHS */}

            <div className="feedback-card strengths-card">

              <div className="feedback-icon">
                ✓
              </div>

              <div>
                <h3>Strengths</h3>

                {strengths.map((item, index) => (
                  <div
                    className="feedback-item"
                    key={index}
                  >
                    <span>✓</span>
                    <p>{item}</p>
                  </div>
                ))}
              </div>

            </div>

            {/* WEAKNESSES */}

            <div className="feedback-card weakness-card">

              <div className="feedback-icon">
                !
              </div>

              <div>
                <h3>Areas to Improve</h3>

                {improvements.map((item, index) => (
                  <div
                    className="feedback-item"
                    key={index}
                  >
                    <span>!</span>
                    <p>{item}</p>
                  </div>
                ))}
              </div>

            </div>

          </div>
        </div>

        {/* =========================
            IMPROVEMENT PLAN
        ========================= */}

        <div className="section">

          <h2>
            Your Improvement Plan
          </h2>

          <div className="improvement-plan">

            <div className="plan-card">
              <div className="plan-number">
                01
              </div>

              <div>
                <h3>
                  Strengthen Technical Knowledge
                </h3>

                <p>
                  Revise the fundamental concepts of your
                  selected interview domain and practice
                  explaining them without looking at notes.
                </p>
              </div>
            </div>

            <div className="plan-card">
              <div className="plan-number">
                02
              </div>

              <div>
                <h3>
                  Structure Your Answers
                </h3>

                <p>
                  Start with a direct answer, explain the
                  concept clearly, and then support it with
                  a practical example whenever possible.
                </p>
              </div>
            </div>

            <div className="plan-card">
              <div className="plan-number">
                03
              </div>

              <div>
                <h3>
                  Practice Speaking
                </h3>

                <p>
                  Practice answering interview questions aloud.
                  Focus on clarity, concise explanations and
                  avoiding unnecessary pauses.
                </p>
              </div>
            </div>

          </div>
        </div>

        {/* =========================
            EYE CONTACT
        ========================= */}

        <div className="eye-contact-card">

          <div>
            <p className="card-label">
              EYE CONTACT
            </p>

            <h2>
              {averageEyeContact}%
            </h2>

            <p>
              Approximate eye-contact measurement during
              the interview.
            </p>
          </div>

          <div className="eye-contact-feedback">

            {averageEyeContact >= 70 ? (
              <>
                <strong>
                  Good camera engagement
                </strong>

                <span>
                  Continue maintaining consistent eye
                  contact with the camera.
                </span>
              </>
            ) : (
              <>
                <strong>
                  Needs improvement
                </strong>

                <span>
                  Try to look toward the camera more
                  consistently while answering.
                </span>
              </>
            )}

          </div>

        </div>

        {/* =========================
            SPEECH + NLP ANALYSIS (optional)
        ========================= */}

        {(hasSpeechData || hasNlpData) && (
          <div className="section">
            <h2>Speech &amp; Language Analysis</h2>

            <div className="metrics-grid analysis-grid">
              {avgWpm !== null && (
                <div className="metric-card">
                  <span>Speaking Rate</span>
                  <strong>{avgWpm} wpm</strong>
                </div>
              )}

              {avgFluency !== null && (
                <div className="metric-card">
                  <span>Fluency</span>
                  <strong>{avgFluency}/10</strong>
                </div>
              )}

              {avgFillers !== null && (
                <div className="metric-card">
                  <span>Filler Words (avg)</span>
                  <strong>{avgFillers}</strong>
                </div>
              )}

              {avgSimilarity !== null && (
                <div className="metric-card">
                  <span>Answer Similarity</span>
                  <strong>{avgSimilarity}/10</strong>
                </div>
              )}
            </div>

            <p className="analysis-note">
              Averages across your evaluated answers. Speech is
              measured from how you spoke; similarity measures how
              closely each answer matched the question.
            </p>
          </div>
        )}

        {/* =========================
            QUESTION RESULTS
        ========================= */}

        <div className="section">

          <div className="section-heading">
            <div>
              <p className="report-label">
                QUESTION ANALYSIS
              </p>

              <h2>
                Question Results
              </h2>

              <p>
                Detailed feedback for each answer you provided.
              </p>
            </div>
          </div>

          <div className="questions-list">

            {evaluations.length === 0 ? (
              <div className="no-results">
                <h3>
                  No evaluation results available
                </h3>

                <p>
                  Complete an interview to view detailed
                  question feedback.
                </p>
              </div>
            ) : (
              evaluations.map((evaluation, index) => {

                const answerData =
                  answers[index];

                const question =
                  getQuestion(
                    evaluation,
                    answerData,
                    index
                  );

                const studentAnswer =
                  getStudentAnswer(
                    answerData
                  );

                return (
                  <div
                    className="question-result"
                    key={index}
                  >

                    {/* QUESTION HEADER */}

                    <div className="question-top">

                      <span>
                        Question {index + 1}
                      </span>

                      <strong>
                        {evaluation?.overall_score || 0}
                        /100
                      </strong>

                    </div>

                    {/* QUESTION */}

                    <div className="question-text">

                      <span>
                        QUESTION
                      </span>

                      <h3>
                        {question}
                      </h3>

                    </div>

                    {/* STUDENT ANSWER */}

                    <div className="student-answer">

                      <strong>
                        Your Answer
                      </strong>

                      <p>
                        {studentAnswer}
                      </p>

                    </div>

                    {/* METRICS */}

                    <div className="mini-metrics">

                      <div>
                        <span>
                          Technical
                        </span>

                        <strong>
                          {toTen(evaluation?.technical_correctness)}
                          /10
                        </strong>
                      </div>

                      <div>
                        <span>
                          Relevance
                        </span>

                        <strong>
                          {toTen(evaluation?.relevance)}
                          /10
                        </strong>
                      </div>

                      <div>
                        <span>
                          Completeness
                        </span>

                        <strong>
                          {toTen(evaluation?.completeness)}
                          /10
                        </strong>
                      </div>

                      <div>
                        <span>
                          Communication
                        </span>

                        <strong>
                          {toTen(evaluation?.communication)}
                          /10
                        </strong>
                      </div>

                    </div>

                    {/* AI FEEDBACK */}

                    {evaluation?.suggestion && (
                      <div className="suggestion">

                        <div className="suggestion-title">
                          💡 AI Improvement Feedback
                        </div>

                        <p>
                          {evaluation.suggestion}
                        </p>

                      </div>
                    )}

                    {/* SPEECH + NLP DETAIL (optional) */}

                    {(() => {
                      const speech = speechOf(evaluation);
                      const nlp = nlpOf(evaluation);
                      const wpm = pick(speech, [
                        "words_per_minute",
                        "wpm",
                        "speaking_rate",
                      ]);
                      const fluency = pick(speech, [
                        "fluency",
                        "fluency_score",
                      ]);
                      const fillers = pick(speech, [
                        "fillers",
                        "filler_words",
                        "filler_count",
                      ]);
                      const similarity = pick(nlp, [
                        "similarity",
                        "semantic_similarity",
                        "similarity_score",
                      ]);
                      const keywords = asArray(
                        pick(nlp, ["keywords", "keyword_match", "key_skills"])
                      );
                      if (
                        wpm === undefined &&
                        fluency === undefined &&
                        fillers === undefined &&
                        similarity === undefined &&
                        keywords.length === 0
                      ) {
                        return null;
                      }
                      return (
                        <div className="mini-metrics">
                          {wpm !== undefined && (
                            <div>
                              <span>Speaking Rate</span>
                              <strong>{wpm} wpm</strong>
                            </div>
                          )}
                          {fluency !== undefined && (
                            <div>
                              <span>Fluency</span>
                              <strong>{toTen(fluency)}/10</strong>
                            </div>
                          )}
                          {fillers !== undefined && (
                            <div>
                              <span>Filler Words</span>
                              <strong>{fillers}</strong>
                            </div>
                          )}
                          {similarity !== undefined && (
                            <div>
                              <span>Similarity</span>
                              <strong>{toTen(similarity)}/10</strong>
                            </div>
                          )}
                          {keywords.length > 0 && (
                            <div>
                              <span>Key Skills</span>
                              <strong>{keywords.join(", ")}</strong>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                  </div>
                );
              })
            )}

          </div>
        </div>

        {/* =========================
            FINAL MESSAGE
        ========================= */}

        <div className="final-feedback">

          <div className="final-feedback-icon">
            ✦
          </div>

          <div>
            <p className="report-label">
              NEXT STEP
            </p>

            <h2>
              Keep practicing and improve one area at a time.
            </h2>

            <p>
              Use this report to identify your weak areas,
              practice similar questions, and retake the
              interview to measure your progress.
            </p>
          </div>

        </div>

        {/* =========================
            ACTION BUTTONS
        ========================= */}

        <div className="report-actions">

          <button
            className="secondary-btn"
            onClick={() => navigate("/dashboard")}
          >
            Back to Dashboard
          </button>

          <button
            className="primary-btn"
            onClick={() =>
              navigate("/interview-setup")
            }
          >
            Retake Interview
          </button>

          <button
            className="secondary-btn"
            onClick={() => window.print()}
          >
            Print Report
          </button>

          <button
            className="secondary-btn"
            onClick={downloadReport}
          >
            Download Report (.md)
          </button>

        </div>
        </div>
      </div>
    </AppLayout>
  );
}

export default InterviewReport;