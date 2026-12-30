import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { Report } from "../types";
import {
  SeverityBadge,
  StatusBadge,
  QualityBadge,
  EngagementBadge,
  AdvisoryBadge,
  ScopeBadge,
} from "../components/Badges";
import ReportSearchBar from "../components/ReportSearchBar";
import { shortId } from "../utils/time";

type Pill = "all" | "needs_triage" | "known_advisory";

const OPEN_STATUSES = new Set(["SUBMITTED", "TRIAGING"]);
const TERMINAL_STATUSES = new Set(["ACCEPTED", "DUPLICATE", "INFORMATIVE", "NOT_APPLICABLE", "RESOLVED", "REJECTED"]);

function formatHours(hours: number): string {
  if (hours < 1) return `${Math.round(hours * 60)}m`;
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function CompanyReports() {
  const [reports, setReports] = useState<Report[]>([]);
  const [searchResults, setSearchResults] = useState<Report[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [pill, setPill] = useState<Pill>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Report | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  function load() {
    setLoading(true);
    api<Report[]>("/reports")
      .then((rows) => {
        setReports(rows);
        if (!selectedId && rows.length > 0) setSelectedId(rows[0].id);
      })
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  const base = searchResults ?? reports;

  const counts = useMemo(
    () => ({
      all: reports.length,
      needs_triage: reports.filter((r) => OPEN_STATUSES.has(r.status)).length,
      known_advisory: reports.filter((r) => !!r.knownAdvisoryId).length,
    }),
    [reports]
  );

  const shown = useMemo(() => {
    if (pill === "needs_triage") return base.filter((r) => OPEN_STATUSES.has(r.status));
    if (pill === "known_advisory") return base.filter((r) => !!r.knownAdvisoryId);
    return base;
  }, [base, pill]);

  const stats = useMemo(() => {
    const qualityScores = reports.map((r) => r.qualityScore).filter((s): s is number => s != null);
    const avgQuality = qualityScores.length
      ? Math.round(qualityScores.reduce((a, b) => a + b, 0) / qualityScores.length)
      : null;

    const responseHours = reports
      .filter((r) => r.lastCompanyResponseAt)
      .map((r) => (new Date(r.lastCompanyResponseAt!).getTime() - new Date(r.createdAt).getTime()) / 3600000)
      .filter((h) => h >= 0);
    const avgResponse = responseHours.length
      ? responseHours.reduce((a, b) => a + b, 0) / responseHours.length
      : null;

    const openCriticalHigh = reports.filter(
      (r) => (r.severity === "HIGH" || r.severity === "CRITICAL") && !TERMINAL_STATUSES.has(r.status)
    ).length;

    return { avgQuality, avgResponse, openCriticalHigh };
  }, [reports]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    setDetailLoading(true);
    setActionMsg(null);
    api<Report>(`/reports/${selectedId}`)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setDetailLoading(false));
  }, [selectedId]);

  useEffect(() => {
    if (shown.length > 0 && !shown.some((r) => r.id === selectedId)) {
      setSelectedId(shown[0].id);
    } else if (shown.length === 0) {
      setSelectedId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  async function refreshAfterAction(msg: string) {
    setActionMsg(msg);
    const rows = await api<Report[]>("/reports");
    setReports(rows);
    if (selectedId) {
      api<Report>(`/reports/${selectedId}`)
        .then(setDetail)
        .catch(() => {});
    }
  }

  async function handleAccept() {
    if (!selectedId) return;
    setActing(true);
    try {
      await api(`/reports/${selectedId}`, { method: "PATCH", body: { status: "ACCEPTED" } });
      await refreshAfterAction("Marked as accepted.");
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setActing(false);
    }
  }

  async function handleRequestInfo() {
    if (!selectedId) return;
    setActing(true);
    try {
      await api(`/reports/${selectedId}/comments`, {
        method: "POST",
        body: { body: "Could you share more detail or a clearer reproduction of this finding?" },
      });
      if (detail?.status === "SUBMITTED") {
        await api(`/reports/${selectedId}`, { method: "PATCH", body: { status: "TRIAGING" } });
      }
      await refreshAfterAction("Requested more info from the reporter.");
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setActing(false);
    }
  }

  async function handleMarkDuplicate() {
    if (!selectedId) return;
    setActing(true);
    try {
      await api(`/reports/${selectedId}`, { method: "PATCH", body: { status: "DUPLICATE" } });
      await refreshAfterAction("Marked as duplicate.");
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setActing(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-10 animate-enter">
      <div className="flex items-start justify-between flex-wrap gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Triage Queue</h1>
          <p className="text-slate-400 mt-1">Verify reports, catch low-signal submissions, and track response times.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setPill("all")}
            className={`btn-press rounded-md px-4 py-2 text-sm font-medium border ${
              pill === "all" ? "bg-red-600 border-red-600 text-white" : "border-slate-700 text-slate-300 hover:bg-slate-800"
            }`}
          >
            All ({counts.all})
          </button>
          <button
            onClick={() => setPill("needs_triage")}
            className={`btn-press rounded-md px-4 py-2 text-sm font-medium border ${
              pill === "needs_triage"
                ? "bg-red-600 border-red-600 text-white"
                : "border-slate-700 text-slate-300 hover:bg-slate-800"
            }`}
          >
            Needs Triage ({counts.needs_triage})
          </button>
          <button
            onClick={() => setPill("known_advisory")}
            className={`btn-press rounded-md px-4 py-2 text-sm font-medium border ${
              pill === "known_advisory"
                ? "bg-red-600 border-red-600 text-white"
                : "border-slate-700 text-slate-300 hover:bg-slate-800"
            }`}
          >
            Known Advisory ({counts.known_advisory})
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        <div className="card-interactive rounded-lg border border-slate-800 p-5">
          <p className="text-xs text-slate-500 mb-2">Avg Quality Signal</p>
          <p className="text-3xl font-bold text-white">{stats.avgQuality != null ? `${stats.avgQuality}%` : "—"}</p>
          <p className="text-xs text-slate-500 mt-1">across {reports.length} report{reports.length === 1 ? "" : "s"}</p>
        </div>
        <div className="card-interactive rounded-lg border border-slate-800 p-5">
          <p className="text-xs text-slate-500 mb-2">Avg Time to First Response</p>
          <p className="text-3xl font-bold text-white">{stats.avgResponse != null ? formatHours(stats.avgResponse) : "—"}</p>
          <p className="text-xs text-slate-500 mt-1">from submission to first company reply</p>
        </div>
        <div className="card-interactive rounded-lg border border-red-900 bg-red-950/20 p-5">
          <p className="text-xs text-red-400/80 mb-2">Open Critical & High</p>
          <p className="text-3xl font-bold text-white">{stats.openCriticalHigh}</p>
          <p className="text-xs text-slate-500 mt-1">not yet resolved, accepted, or rejected</p>
        </div>
      </div>

      <ReportSearchBar onResults={(r) => setSearchResults(r)} onClear={() => setSearchResults(null)} />

      {loading && (
        <div className="rounded-lg border border-slate-800 overflow-hidden">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="px-4 py-3 border-b border-slate-800 last:border-0 flex items-center gap-3">
              <div className="skeleton h-4 w-10" />
              <div className="skeleton h-4 flex-1" />
              <div className="skeleton h-4 w-16" />
              <div className="skeleton h-4 w-12" />
            </div>
          ))}
        </div>
      )}
      {!loading && shown.length === 0 && <p className="text-slate-400 animate-fade-in">No reports match this view.</p>}

      {!loading && shown.length > 0 && (
        <div className="grid lg:grid-cols-[1.3fr_1fr] gap-5 items-start">
          {/* Left: findings table */}
          <div className="rounded-lg border border-slate-800 overflow-hidden">
            <div className="grid grid-cols-[70px_1fr_90px_70px_100px] gap-2 px-4 py-2 text-xs text-slate-500 border-b border-slate-800 bg-slate-900/40">
              <span>ID</span>
              <span>Finding & Program</span>
              <span>Severity</span>
              <span>Signal</span>
              <span>Status</span>
            </div>
            <div className="divide-y divide-slate-800">
              {shown.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelectedId(r.id)}
                  className={`stagger-item grid grid-cols-[70px_1fr_90px_70px_100px] gap-2 px-4 py-3 w-full text-left text-sm transition-colors duration-150 hover:bg-slate-900/60 ${
                    r.id === selectedId ? "bg-slate-900/80 border-l-2 border-red-500" : "border-l-2 border-transparent"
                  }`}
                >
                  <span className="text-slate-500 text-xs pt-0.5">{shortId(r.id)}</span>
                  <span>
                    <span className="block text-white font-medium">{r.title}</span>
                    <span className="block text-xs text-slate-500">
                      {r.programTitle} {r.hackerName && <>· @{r.hackerName}</>}
                    </span>
                  </span>
                  <span className="pt-0.5">
                    <SeverityBadge value={r.severity} />
                  </span>
                  <span className="pt-0.5 text-xs text-slate-400">
                    {r.qualityScore != null ? `${r.qualityScore}%` : "—"}
                  </span>
                  <span className="pt-0.5">
                    <StatusBadge value={r.status} />
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Right: detail panel */}
          <div className="rounded-lg border border-slate-800 p-5 sticky top-20">
            {detailLoading && (
              <div className="space-y-3">
                <div className="skeleton h-5 w-1/2" />
                <div className="skeleton h-4 w-full" />
                <div className="skeleton h-4 w-5/6" />
                <div className="skeleton h-20 w-full" />
              </div>
            )}
            {!detailLoading && detail && (
              <div key={detail.id} className="animate-scale-in">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-slate-500">{shortId(detail.id)}</span>
                  <SeverityBadge value={detail.severity} />
                </div>
                <h2 className="text-lg font-semibold text-white mb-2">{detail.title}</h2>
                <div className="flex flex-wrap gap-2 mb-4">
                  {detail.qualityScore != null && <QualityBadge score={detail.qualityScore} />}
                  {detail.engagement && <EngagementBadge value={detail.engagement.status} />}
                  {detail.scopeVerdict && <ScopeBadge value={detail.scopeVerdict} />}
                  {detail.knownAdvisory && (
                    <AdvisoryBadge cveId={detail.knownAdvisory.cveId} severity={detail.knownAdvisory.severity} />
                  )}
                  {detail.duplicateOf && (
                    <span className="animate-badge-pop inline-block rounded-full px-2 py-0.5 text-xs font-medium bg-amber-900 text-amber-300 transition-transform hover:scale-110">
                      Possible duplicate
                    </span>
                  )}
                </div>

                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Report summary</p>
                <p className="text-sm text-slate-300 mb-4 line-clamp-4">{detail.description}</p>

                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Steps to reproduce</p>
                <pre className="rounded-md bg-black border border-slate-800 p-3 text-xs text-slate-300 whitespace-pre-wrap mb-4 max-h-40 overflow-y-auto font-mono">
                  {detail.stepsToReproduce}
                </pre>

                {detail.knownAdvisory && (
                  <div className="rounded-md bg-red-950/30 border border-red-900 p-3 text-xs text-red-300 mb-3">
                    <p className="font-medium">{detail.knownAdvisory.title}</p>
                    {detail.knownAdvisoryNote && <p className="text-red-400/70 mt-1">{detail.knownAdvisoryNote}</p>}
                  </div>
                )}
                {detail.roadmapNote && (
                  <div className="rounded-md bg-slate-800/60 border border-slate-700 p-3 text-xs text-slate-400 whitespace-pre-wrap mb-4">
                    <p className="text-slate-300 mb-1 font-medium">Upstream roadmap context</p>
                    {detail.roadmapNote}
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-slate-500 mb-4 border-t border-slate-800 pt-3">
                  <span>
                    Reported by <span className="text-slate-300">{detail.hackerName}</span>
                  </span>
                  <Link to={`/reports/${detail.id}`} className="text-red-400 hover:underline font-medium">
                    View full report
                  </Link>
                </div>

                {actionMsg && <p className="animate-toast text-xs text-red-300 mb-2">{actionMsg}</p>}

                <div className="space-y-2">
                  <button
                    onClick={handleAccept}
                    disabled={acting}
                    className="btn-press w-full rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-500 disabled:opacity-50"
                  >
                    Accept finding
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={handleRequestInfo}
                      disabled={acting}
                      className="btn-press rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                    >
                      Request info
                    </button>
                    <button
                      onClick={handleMarkDuplicate}
                      disabled={acting}
                      className="btn-press rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                    >
                      Mark duplicate
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
