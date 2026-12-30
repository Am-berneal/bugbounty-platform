import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { FanoutAlert } from "../types";

// USP 3 — Dependency-wide blast-radius fan-out notifications. Shows a small
// bell with an unread count; clicking expands the list of alerts triggered
// when another program's report flagged a dependency this company also uses.
export default function NotificationsBell() {
  const [alerts, setAlerts] = useState<FanoutAlert[]>([]);
  const [open, setOpen] = useState(false);
  const [wiggle, setWiggle] = useState(false);
  const prevUnreadRef = useRef<number | null>(null);

  function load() {
    api<FanoutAlert[]>("/notifications")
      .then(setAlerts)
      .catch(() => {});
  }

  useEffect(load, []);

  const unread = alerts.filter((a) => !a.readAt).length;

  useEffect(() => {
    const prev = prevUnreadRef.current;
    prevUnreadRef.current = unread;
    if (prev != null && unread > prev) {
      setWiggle(true);
      const t = setTimeout(() => setWiggle(false), 550);
      return () => clearTimeout(t);
    }
  }, [unread]);

  async function markRead(id: string) {
    await api(`/notifications/${id}/read`, { method: "PATCH" });
    load();
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="btn-press relative rounded-md border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800 transition-transform"
      >
        <span className={`inline-block ${wiggle ? "animate-bell-wiggle" : ""}`}>🔔</span> Alerts
        {unread > 0 && (
          <span className="animate-pulse-ring absolute -top-1.5 -right-1.5 rounded-full bg-red-500 text-white text-[10px] leading-none px-1.5 py-0.5">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="animate-scale-in absolute right-0 mt-2 w-96 max-h-96 overflow-y-auto rounded-lg border border-slate-800 bg-slate-900 shadow-xl z-20">
          <div className="p-3 border-b border-slate-800 text-sm font-medium text-slate-200">
            Blast-radius alerts
          </div>
          {alerts.length === 0 && (
            <p className="p-4 text-sm text-slate-500">
              No alerts yet. You'll be notified here if a dependency your programs declare turns up in a known-vulnerability
              match on another program.
            </p>
          )}
          <div className="divide-y divide-slate-800">
            {alerts.map((a) => (
              <div
                key={a.id}
                className={`p-3 text-sm transition-colors hover:bg-slate-800/40 ${a.readAt ? "opacity-60" : ""}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-amber-300">{a.packageName}</span>
                  <span className="text-xs text-slate-500">{new Date(a.createdAt).toLocaleDateString()}</span>
                </div>
                <p className="text-slate-300">{a.message}</p>
                <div className="flex items-center justify-between mt-2">
                  <Link to={`/programs/${a.programId}`} className="link-underline text-xs text-red-400">
                    {a.programTitle ?? "View program"}
                  </Link>
                  {!a.readAt && (
                    <button
                      onClick={() => markRead(a.id)}
                      className="btn-press text-xs text-slate-400 hover:text-white underline"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
