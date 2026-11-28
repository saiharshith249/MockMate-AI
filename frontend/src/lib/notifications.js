import api from "../services/api";
import { supabase } from "./supabase";

// Notifications are built ONLY from real user activity:
// completed interviews (backend) and analysed resumes (Supabase).
// Nothing here is invented — an empty inbox shows an empty state.

const SEEN_KEY = (userId) => `mockmate-notif-seen-${userId}`;
const PREFS_KEY = "mockmate-notif-prefs";

export const DEFAULT_PREFS = {
  interviews: true,
  resume: true,
};

export function readPrefs() {
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(PREFS_KEY) || "{}"
    );
    return { ...DEFAULT_PREFS, ...stored };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs) {
  try {
    window.localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({ ...DEFAULT_PREFS, ...prefs })
    );
  } catch {
    // Storage unavailable — prefs apply for this session only.
  }
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Fetch the user's real activity and turn it into notifications.
export async function fetchNotifications(userId) {
  const items = [];

  if (!userId) return items;

  const prefs = readPrefs();

  // Interviews (newest first).
  if (prefs.interviews) {
    try {
      const response = await api.get("/api/interviews", {
        params: { user_id: userId },
      });
      const list = response?.data?.interviews;
      if (Array.isArray(list)) {
        list.slice(0, 10).forEach((item) => {
          const score = Number(item?.overall_score);
          items.push({
            id: `interview-${item?.id || item?.created_at}`,
            type: "interview",
            icon: "◉",
            title: `Interview completed — ${item?.domain || "General"}`,
            sub: `${Number.isFinite(score) ? `Score ${score}/100` : "Completed"} · ${item?.difficulty || ""} · ${formatDate(item?.created_at)}`.replace(
              " ·  · ",
              " · "
            ),
            time: item?.created_at ? new Date(item.created_at).getTime() : 0,
            link: "/performance",
          });
        });
      }
    } catch (error) {
      console.error("Notifications: interview fetch failed:", error);
    }
  }

  // Resumes with an ATS score.
  if (prefs.resume) {
    try {
      const { data } = await supabase
        .from("resumes")
        .select("id, file_name, ats_score, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(10);
      (data || []).forEach((row) => {
        if (row?.ats_score === null || row?.ats_score === undefined) return;
        items.push({
          id: `resume-${row.id}`,
          type: "resume",
          icon: "▣",
          title: `Resume analysed — ATS ${row.ats_score}/100`,
          sub: `${row.file_name || "Your resume"} · ${formatDate(row.created_at)}`,
          time: row?.created_at ? new Date(row.created_at).getTime() : 0,
          link: "/resume",
        });
      });
    } catch (error) {
      console.error("Notifications: resume fetch failed:", error);
    }
  }

  items.sort((a, b) => (b.time || 0) - (a.time || 0));
  return items.slice(0, 10);
}

export function readSeenAt(userId) {
  if (!userId) return 0;
  try {
    return Number(window.localStorage.getItem(SEEN_KEY(userId)) || 0);
  } catch {
    return 0;
  }
}

export function markSeen(userId) {
  if (!userId) return;
  try {
    window.localStorage.setItem(SEEN_KEY(userId), String(Date.now()));
  } catch {
    // Ignore storage failures.
  }
}
