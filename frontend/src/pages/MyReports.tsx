import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { Report } from "../types";
import { SeverityBadge, StatusBadge } from "../components/Badges";
import ReportSearchBar from "../components/ReportSearchBar";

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
    <div className="max-w-4xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-semibold text-white mb-6">My reports</h1>
      <ReportSearchBar onResults={(r) => setFiltered(r)} onClear={() => setFiltered(null)} />
      {loading && <p className="text-slate-400">Loading...</p>}
      {!loading && shown.length === 0 && filtered && (
        <p className="text-slate-400">No reports match that search.</p>
      )}
      {!loading && reports.length === 0 && !filtered && (
        <p className="text-slate-400">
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
            className="block rounded-lg border border-slate-800 p-4 hover:border-red-600"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-medium text-white">{r.title}</h2>
              <div className="flex gap-2">
                <SeverityBadge value={r.severity} />
                <StatusBadge value={r.status} />
              </div>
            </div>
            <p className="text-sm text-slate-400 mt-1">{r.programTitle}</p>
            {r.rewardAmount != null && (
              <p className="text-sm text-red-400 mt-1">
                Reward: ${r.rewardAmount} {r.paidAt ? "(paid)" : "(pending payment)"}
              </p>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
