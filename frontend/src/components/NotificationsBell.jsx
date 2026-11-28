import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import {
  fetchNotifications,
  markSeen,
  readSeenAt,
} from "../lib/notifications";

// Bell with a dropdown fed ONLY by real activity (recent interviews
// and resume analyses). The badge counts items newer than the last
// time the panel was opened. Empty inbox → honest empty state.
function NotificationsBell({ open, onToggle, onOpened, onUnreadChange }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [seenAt, setSeenAt] = useState(() => readSeenAt(user?.id));
  const loadedForRef = useRef(null);

  useEffect(() => {
    if (!user?.id || loadedForRef.current === user.id) return;
    loadedForRef.current = user.id;
    let mounted = true;
    setLoading(true);
    fetchNotifications(user.id)
      .then((list) => {
        if (mounted) setItems(list);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const unread = items.filter((item) => (item.time || 0) > seenAt).length;

  // Report the unread count up so the sidebar badge matches.
  useEffect(() => {
    if (onUnreadChange) onUnreadChange(unread);
  }, [unread, onUnreadChange]);

  const handleToggle = () => {
    if (!open) {
      markSeen(user?.id);
      setSeenAt(Date.now());
      if (onOpened) onOpened();
    }
    onToggle();
  };

  return (
    <div className="notif-wrap">
      <button
        type="button"
        className="notif-bell"
        onClick={handleToggle}
        aria-label={
          unread > 0
            ? `Notifications, ${unread} unread`
            : "Notifications"
        }
        aria-expanded={open}
      >
        <span className="notif-bell-icon">🔔</span>
        {unread > 0 && (
          <span className="notif-badge">{unread > 9 ? "9+" : unread}</span>
        )}
      </button>

      {open && (
        <div className="notif-panel" role="dialog" aria-label="Notifications">
          <div className="notif-panel-header">
            <strong>Notifications</strong>
            <span>
              {unread > 0 ? `${unread} new` : "All caught up"}
            </span>
          </div>

          {loading ? (
            <div className="notif-empty">
              <div className="skeleton skeleton-line" style={{ width: "80%" }} />
              <div className="skeleton skeleton-line" style={{ width: "60%" }} />
              <div className="skeleton skeleton-line" style={{ width: "70%" }} />
            </div>
          ) : items.length === 0 ? (
            <div className="notif-empty">
              <span className="notif-empty-icon">🔔</span>
              <strong>No notifications yet</strong>
              <p>
                Complete an interview or upload a resume and updates will
                show up here.
              </p>
            </div>
          ) : (
            <ul className="notif-list">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="notif-item"
                    onClick={() => {
                      onToggle();
                      navigate(item.link);
                    }}
                  >
                    <span className="notif-item-icon">{item.icon}</span>
                    <span className="notif-item-text">
                      <strong>{item.title}</strong>
                      <small>{item.sub}</small>
                    </span>
                    {(item.time || 0) > seenAt && (
                      <span className="notif-dot" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default NotificationsBell;
