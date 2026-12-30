import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { Report } from "../types";
import { SeverityBadge, StatusBadge, QualityBadge } from "../components/Badges";
import ReportSearchBar from "../components/ReportSearchBar";

export default function CompanyReports() {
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
      <h1 className="text-2xl font-semibold text-white mb-6">Incoming reports</h1>
      <ReportSearchBar onResults={(r) => setFiltered(r)} onClear={() => setFiltered(null)} />
      {loading && <p className="text-slate-400">Loading...</p>}
      {!loading && shown.length === 0 && filtered && (
        <p className="text-slate-400">No reports match that search.</p>
      )}
      {!loading && reports.length === 0 && !filtered && (
        <p className="text-slate-400">No reports have been submitted to your programs yet.</p>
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
            <p className="text-sm text-slate-400 mt-1">
              {r.programTitle} · from {r.hackerName}
            </p>
            <div className="flex items-center gap-2 mt-2">
              {r.duplicateOfId && (
                <span className="rounded-full px-2 py-0.5 text-xs font-medium bg-amber-900 text-amber-300">
                  Possible duplicate
                </span>
              )}
              {r.qualityScore != null && <QualityBadge score={r.qualityScore} />}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
