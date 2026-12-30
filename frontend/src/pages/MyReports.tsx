import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { Report } from "../types";
import { SeverityBadge, StatusBadge } from "../components/Badges";
import ReportSearchBar from "../components/ReportSearchBar";
import { shortId, timeAgo } from "../utils/time";

export default function MyReports() {
  const [reports, setReports] = useState<Report[]>([]);
  const [filtered, setFiltered] = useState<Report[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<Report[]>("/reports")
      .then(setReports)
      .finally(() => setLoading(false));
  }, []);

  const shown = filtered ?? reports;

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 animate-enter">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-white">My Reports</h1>
        <p className="text-slate-400 text-sm mt-1">Track submitted vulnerability reports, triage status, and bounty payouts.</p>
      </div>
      <ReportSearchBar onResults={(r) => setFiltered(r)} onClear={() => setFiltered(null)} />
      {loading && (
        <div className="grid gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-lg border border-slate-800 p-4 space-y-2">
              <div className="skeleton h-4 w-1/2" />
              <div className="skeleton h-3 w-1/3" />
            </div>
          ))}
        </div>
      )}
      {!loading && shown.length === 0 && filtered && (
        <p className="text-slate-400 animate-fade-in">No reports match that search.</p>
      )}
      {!loading && reports.length === 0 && !filtered && (
        <p className="text-slate-400 animate-fade-in">
          You haven't submitted any reports yet.{" "}
          <Link to="/programs" className="text-red-400 underline">
            Browse programs
          </Link>
          .
        </p>
      )}
      <div className="grid gap-3">
        {shown.map((r) => (
          <Link
            key={r.id}
            to={`/reports/${r.id}`}
            className="card-interactive stagger-item block rounded-lg border border-slate-800 p-4 hover:border-red-600"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-medium text-white transition-colors">{r.title}</h2>
                <div className="flex items-center gap-2 mt-1.5">
                  <SeverityBadge value={r.severity} />
                  <StatusBadge value={r.status} />
                  <span className="text-xs text-slate-500">
                    {r.programTitle} · {shortId(r.id)} · {timeAgo(r.createdAt)}
                  </span>
                </div>
              </div>
              {r.rewardAmount != null && (
                <div className="text-right shrink-0">
                  <p className="text-red-400 font-semibold text-lg">${r.rewardAmount.toLocaleString()}</p>
                  <p className="text-xs text-slate-500">{r.paidAt ? "Paid" : "Pending"}</p>
                </div>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
