import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../lib/auth";
import AppLayout from "../components/AppLayout";
import "./Performance.css";

// Performance: real stats and history from saved interviews.
// Every number here comes from GET /api/interviews?user_id= —
// nothing is invented. "View report" loads the full saved
// interview (evaluations + answers) and opens the report page.
function Performance() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loadingReportId, setLoadingReportId] = useState(null);

  useEffect(() => {
    if (!user?.id) return;
    let mounted = true;
    setLoading(true);
    setError("");
    api
      .get("/api/interviews", { params: { user_id: user.id } })
      .then((response) => {
        if (!mounted) return;
        const list = response?.data?.interviews;
        setInterviews(Array.isArray(list) ? list : []);
      })
      .catch((fetchError) => {
        console.error("Performance history error:", fetchError);
        if (mounted) {
          setError(
            "Could not load your interviews right now. Check the backend is running and try again."
          );
          setInterviews([]);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const scores = interviews
    .map((item) => Number(item?.overall_score))
    .filter((score) => Number.isFinite(score));
  const total = interviews.length;
  const best = scores.length > 0 ? Math.max(...scores) : null;
  const average =
    scores.length > 0
      ? Math.round(
          scores.reduce((sum, score) => sum + score, 0) / scores.length
        )
      : null;
  const latest = interviews[0] || null;

  const byDomain = {};
  interviews.forEach((item) => {
    const key = item?.domain || "General";
    byDomain[key] = (byDomain[key] || 0) + 1;
  });
  const topDomains = Object.entries(byDomain)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const formatDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const viewReport = async (item) => {
    setLoadingReportId(item?.id);
    try {
      const response = await api.get(`/api/interviews/${item.id}`, {
        params: { user_id: user?.id },
      });
      const full = response?.data?.interview;
      if (!full) throw new Error("Interview not found");
      navigate("/interview-report", {
        state: {
          report: {
            evaluations: full.evaluations || [],
            answers: full.answers || [],
            meta: {
              date: full.created_at,
              domain: full.domain,
              difficulty: full.difficulty,
            },
            skill_gap: full.skill_gap || null,
            careers: full.careers || [],
            overall_score: full.overall_score,
          },
        },
      });
    } catch (reportError) {
      console.error("Load interview report error:", reportError);
      setError("Could not open that interview's report. Please try again.");
    } finally {
      setLoadingReportId(null);
    }
  };

  return (
    <AppLayout
      active="performance"
      title="Performance"
      subtitle="Your interview history, scores and progress over time."
    >
      <div className="performance-page">
        {/* Stat cards */}
        <section className="perf-stats">
          <div className="perf-stat-card">
            <span className="perf-stat-label">INTERVIEWS</span>
            <strong className="perf-stat-value">
              {loading ? "…" : total}
            </strong>
            <span className="perf-stat-sub">Completed sessions</span>
          </div>

          <div className="perf-stat-card">
            <span className="perf-stat-label">BEST SCORE</span>
            <strong className="perf-stat-value">
              {loading ? "…" : best === null ? "—" : `${best}`}
              {!loading && best !== null && (
                <small> /100</small>
              )}
            </strong>
            <span className="perf-stat-sub">Personal best</span>
          </div>

          <div className="perf-stat-card">
            <span className="perf-stat-label">AVERAGE</span>
            <strong className="perf-stat-value">
              {loading ? "…" : average === null ? "—" : `${average}`}
              {!loading && average !== null && (
                <small> /100</small>
              )}
            </strong>
            <span className="perf-stat-sub">Across all interviews</span>
          </div>

          <div className="perf-stat-card">
            <span className="perf-stat-label">LATEST</span>
            <strong className="perf-stat-value perf-stat-domain">
              {loading ? "…" : latest ? latest.domain || "General" : "—"}
            </strong>
            <span className="perf-stat-sub">
              {latest
                ? `${Number(latest.overall_score) || 0}/100 · ${formatDate(latest.created_at)}`
                : "No interviews yet"}
            </span>
          </div>
        </section>

        {/* Domains practised */}
        {!loading && topDomains.length > 0 && (
          <section className="perf-card">
            <h2>Domains practised</h2>
            <div className="perf-domains">
              {topDomains.map(([domain, count]) => (
                <div key={domain} className="perf-domain-row">
                  <span>{domain}</span>
                  <div className="perf-domain-bar">
                    <span
                      style={{
                        width: `${Math.min(100, (count / total) * 100)}%`,
                      }}
                    />
                  </div>
                  <strong>
                    {count} {count === 1 ? "interview" : "interviews"}
                  </strong>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* History */}
        <section className="perf-card">
          <div className="perf-history-head">
            <h2>Interview history</h2>
            <button
              type="button"
              className="perf-cta"
              onClick={() => navigate("/interview-setup")}
            >
              Take a new interview →
            </button>
          </div>

          {loading ? (
            <div className="perf-loading">
              <div className="skeleton skeleton-line" style={{ width: "90%" }} />
              <div className="skeleton skeleton-line" style={{ width: "75%" }} />
              <div className="skeleton skeleton-line" style={{ width: "85%" }} />
              <p>Loading your interviews…</p>
            </div>
          ) : error ? (
            <div className="perf-error">
              <span>{error}</span>
              <button type="button" onClick={() => window.location.reload()}>
                Retry
              </button>
            </div>
          ) : interviews.length === 0 ? (
            <div className="perf-empty">
              <span className="perf-empty-icon">◉</span>
              <h3>No interviews yet</h3>
              <p>
                Complete your first AI mock interview and your scores and
                progress will show up here.
              </p>
              <button
                type="button"
                className="perf-cta"
                onClick={() => navigate("/interview-setup")}
              >
                Take your first interview →
              </button>
            </div>
          ) : (
            <ul className="perf-list">
              {interviews.map((item) => (
                <li key={item?.id} className="perf-row">
                  <div className="perf-row-info">
                    <strong>{item?.domain || "General"}</strong>
                    <span>{item?.difficulty || ""}</span>
                    <small>{formatDate(item?.created_at)}</small>
                  </div>
                  <strong className="perf-row-score">
                    {Number(item?.overall_score) || 0}
                    <small>/100</small>
                  </strong>
                  <button
                    type="button"
                    className="perf-view-btn"
                    disabled={loadingReportId === item?.id}
                    onClick={() => viewReport(item)}
                  >
                    {loadingReportId === item?.id ? (
                      <>
                        <span className="btn-spinner" />
                        Loading…
                      </>
                    ) : (
                      "View report →"
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppLayout>
  );
}

export default Performance;
