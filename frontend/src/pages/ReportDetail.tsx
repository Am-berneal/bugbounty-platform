import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, apiUpload, ApiError, downloadAttachment } from "../api/client";
import { Report, ReportStatus, Severity } from "../types";
import { useAuth } from "../context/AuthContext";
import { SeverityBadge, StatusBadge, ScopeBadge, QualityBadge, EngagementBadge, AdvisoryBadge } from "../components/Badges";
import { shortId, timeAgo } from "../utils/time";

const STATUS_OPTIONS: ReportStatus[] = [
  "SUBMITTED",
  "TRIAGING",
  "ACCEPTED",
  "DUPLICATE",
  "INFORMATIVE",
  "NOT_APPLICABLE",
  "RESOLVED",
  "REJECTED",
];
const SEVERITY_OPTIONS: Severity[] = ["NONE", "LOW", "MEDIUM", "HIGH", "CRITICAL"];

export default function ReportDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [posting, setPosting] = useState(false);

  // triage local state
  const [status, setStatus] = useState<ReportStatus>("SUBMITTED");
  const [severity, setSeverity] = useState<Severity>("NONE");
  const [reward, setReward] = useState<string>("");
  const [savingTriage, setSavingTriage] = useState(false);
  const [triageMsg, setTriageMsg] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // USP 5 — internal triage note (visible to the hacker only if the program
  // has opted into Open Triage mode).
  const [triageNote, setTriageNote] = useState("");
  const [postingNote, setPostingNote] = useState(false);

  function load() {
    if (!id) return;
    api<Report>(`/reports/${id}`)
      .then((r) => {
        setReport(r);
        setStatus(r.status);
        setSeverity(r.severity);
        setReward(r.rewardAmount != null ? String(r.rewardAmount) : "");
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(load, [id]);

  const isOwnerCompany = user?.role === "COMPANY" && report && user.id === report.companyUserId;

  async function handleComment(e: FormEvent) {
    e.preventDefault();
    if (!id || !comment.trim()) return;
    setPosting(true);
    try {
      await api(`/reports/${id}/comments`, { method: "POST", body: { body: comment } });
      setComment("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setPosting(false);
    }
  }

  async function saveTriage(markPaid = false) {
    if (!id) return;
    setSavingTriage(true);
    setTriageMsg(null);
    try {
      await api(`/reports/${id}`, {
        method: "PATCH",
        body: {
          status,
          severity,
          rewardAmount: reward === "" ? null : Number(reward),
          ...(markPaid ? { markPaid: true } : {}),
        },
      });
      setTriageMsg(markPaid ? "Marked as paid." : "Saved.");
      load();
    } catch (err) {
      setTriageMsg(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setSavingTriage(false);
    }
  }

  async function handleTriageNote(e: FormEvent) {
    e.preventDefault();
    if (!id || !triageNote.trim()) return;
    setPostingNote(true);
    try {
      await api(`/reports/${id}/triage-notes`, { method: "POST", body: { note: triageNote } });
      setTriageNote("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setPostingNote(false);
    }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !id) return;
    setUploading(true);
    setUploadError(null);
    try {
      await apiUpload(`/reports/${id}/attachments`, file);
      load();
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function formatBytes(n: number): string {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  if (loading) return <div className="max-w-3xl mx-auto px-4 py-10 text-slate-400">Loading...</div>;
  if (error) return <div className="max-w-3xl mx-auto px-4 py-10 text-red-400">{error}</div>;
  if (!report) return null;

  const backHref = isOwnerCompany ? "/dashboard/reports" : "/my-reports";
  const backLabel = isOwnerCompany ? "Back to Reports" : "Back to My Reports";

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 animate-enter">
      <Link to={backHref} className="text-sm text-slate-400 hover:text-white transition-colors">
        ← {backLabel}
      </Link>

      <div className="mt-4 rounded-lg border border-slate-800 p-6">
        <p className="text-xs text-slate-500 font-mono mb-1">
          {shortId(report.id)} · {report.programTitle}
        </p>
        <div className="flex items-start justify-between flex-wrap gap-3">
          <h1 className="text-2xl font-semibold text-white">{report.title}</h1>
          <div className="flex gap-2 flex-wrap">
            <SeverityBadge value={report.severity} />
            <StatusBadge value={report.status} />
            {report.engagement && <EngagementBadge value={report.engagement.status} />}
          </div>
        </div>
        <p className="text-slate-400 mt-1">
          Reported by {report.hackerName && <span className="text-slate-300">{report.hackerName}</span>} ·{" "}
          {timeAgo(report.createdAt)}
        </p>
        {report.rewardAmount != null && (
          <p className="text-red-400 font-medium mt-3">
            Reward: ${report.rewardAmount.toLocaleString()}{" "}
            {report.paidAt ? `· paid ${new Date(report.paidAt).toLocaleDateString()}` : "· not yet paid"}
          </p>
        )}
      </div>

      {(report.scopeVerdict || report.qualityScore != null || report.knownAdvisory || report.roadmapNote) && (
        <div className="mt-5 rounded-lg border border-slate-800 p-6">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
            <h3 className="text-lg font-semibold text-white">Automated checks</h3>
            <div className="flex flex-wrap items-center gap-2">
              {report.scopeVerdict && <ScopeBadge value={report.scopeVerdict} />}
              {report.qualityScore != null && <QualityBadge score={report.qualityScore} />}
              {report.suggestedSeverity && report.suggestedSeverity !== report.severity && (
                <span className="rounded-full px-2 py-0.5 text-xs font-medium bg-indigo-900 text-indigo-300">
                  Suggested severity: {report.suggestedSeverity}
                </span>
              )}
              {report.knownAdvisory && (
                <AdvisoryBadge cveId={report.knownAdvisory.cveId} severity={report.knownAdvisory.severity} />
              )}
            </div>
          </div>

          {report.scopeReason && <p className="text-xs text-slate-500 mb-2">{report.scopeReason}</p>}
          {report.duplicateOf && (
            <p className="text-xs text-amber-400 mb-2">
              Possibly a duplicate of{" "}
              <Link to={`/reports/${report.duplicateOf.id}`} className="underline">
                {report.duplicateOf.title}
              </Link>{" "}
              ({report.duplicateOf.status}){report.duplicateScore != null && ` · ${Math.round(report.duplicateScore * 100)}% similar`}
            </p>
          )}
          {report.qualityFlags && report.qualityFlags.length > 0 && (
            <ul className="list-disc list-inside text-xs text-slate-500 mb-2">
              {report.qualityFlags.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          )}

          {(report.knownAdvisory || report.roadmapNote) && (
            <div className="grid sm:grid-cols-2 gap-3 mt-2">
              {report.knownAdvisory && (
                <div className="rounded-md bg-red-600 p-4 text-sm text-white">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold">⚠ Known vulnerability advisory</span>
                    {report.knownAdvisory.cveId && <span className="font-mono text-xs">{report.knownAdvisory.cveId}</span>}
                  </div>
                  <p className="text-red-50/90">{report.knownAdvisory.title}</p>
                  {report.knownAdvisory.description && (
                    <p className="text-red-100/70 mt-1 text-xs">{report.knownAdvisory.description}</p>
                  )}
                  {report.knownAdvisory.patchedVersion && (
                    <p className="text-xs mt-1">Patched version: {report.knownAdvisory.patchedVersion}</p>
                  )}
                </div>
              )}
              {report.roadmapNote && (
                <div className="rounded-md bg-slate-900 border border-slate-700 p-4 text-xs text-slate-400 whitespace-pre-wrap">
                  <p className="text-slate-300 mb-1 font-medium">ⓘ Upstream roadmap context</p>
                  {report.roadmapNote}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-5 grid lg:grid-cols-[1.4fr_1fr] gap-5 items-start">
        {/* Left column: content */}
        <div className="space-y-5">
          <div className="rounded-lg border border-slate-800 p-6">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-2">Description</h2>
            <p className="text-slate-200 whitespace-pre-wrap">{report.description}</p>
          </div>

          <div className="rounded-lg border border-slate-800 p-6">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-2">Steps to reproduce</h2>
            <pre className="rounded-md bg-black border border-slate-800 p-3 text-sm text-slate-200 whitespace-pre-wrap font-mono">
              {report.stepsToReproduce}
            </pre>
          </div>

          <div className="rounded-lg border border-slate-800 p-6">
            <h2 className="text-lg font-medium text-white mb-4">
              Attachments {report.attachments?.length ? `(${report.attachments.length})` : ""}
            </h2>
            <div className="space-y-2 mb-4">
              {report.attachments?.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-md bg-black border border-slate-800 p-3 transition-colors hover:border-slate-700"
                >
                  <div>
                    <button
                      onClick={() => downloadAttachment(report.id, a.id, a.filename)}
                      className="text-red-400 hover:underline font-medium"
                    >
                      {a.filename}
                    </button>
                    <p className="text-xs text-slate-500">
                      {a.mimetype} · {formatBytes(a.sizeBytes)} · {new Date(a.createdAt).toLocaleString()}
                    </p>
                    {a.extractedText && (
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                        Extracted text: "{a.extractedText.slice(0, 160)}
                        {a.extractedText.length > 160 ? "…" : ""}"
                      </p>
                    )}
                  </div>
                </div>
              ))}
              {!report.attachments?.length && <p className="text-slate-500 text-sm">No attachments yet.</p>}
            </div>
            {user && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt"
                  onChange={handleFileChange}
                  disabled={uploading}
                  className="text-sm text-slate-400 file:mr-3 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-slate-200 hover:file:bg-slate-700"
                />
                {uploading && <p className="text-xs text-slate-500 mt-1">Uploading...</p>}
                {uploadError && <p className="text-xs text-red-400 mt-1">{uploadError}</p>}
                <p className="text-xs text-slate-600 mt-1">
                  PDF, PNG, JPEG, GIF, WEBP, or TXT · up to 15MB. Text is auto-extracted from PDFs.
                </p>
              </div>
            )}
          </div>

          {report.triageLog && report.triageLog.length > 0 && (
            <div className="rounded-lg border border-slate-800 p-6">
              <h2 className="text-lg font-medium text-white mb-4">Triage timeline</h2>
              <ul className="space-y-3">
                {report.triageLog.map((t) => (
                  <li key={t.id} className="text-sm flex items-start gap-3">
                    <span className="mt-1.5 h-2 w-2 rounded-full bg-red-500 shrink-0" />
                    <div>
                      <p className="text-slate-200 font-medium">
                        {t.note ?? t.action}{" "}
                        {t.visibility === "internal" && (
                          <span className="text-xs text-indigo-400 font-normal">(internal note, shared via Open Triage)</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-600">
                        {t.actorName ?? "System"} · {timeAgo(t.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-lg border border-slate-800 p-6">
            <h2 className="text-lg font-medium text-white mb-4">
              Comments {report.comments?.length ? `(${report.comments.length})` : ""}
            </h2>
            <div className="space-y-3 mb-5">
              {report.comments?.map((c) => (
                <div key={c.id} className="rounded-md bg-black border border-slate-800 p-3">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span>
                      {c.authorName} <span className="text-slate-600">· {c.authorRole}</span>
                    </span>
                    <span>{timeAgo(c.createdAt)}</span>
                  </div>
                  <p className="text-slate-200 whitespace-pre-wrap">{c.body}</p>
                </div>
              ))}
              {!report.comments?.length && <p className="text-slate-500 text-sm">No comments yet.</p>}
            </div>
            {user && (
              <form onSubmit={handleComment} className="flex gap-2">
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Write a reply to the researcher or team..."
                  className="flex-1 rounded-md bg-black border border-slate-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                />
                <button
                  type="submit"
                  disabled={posting || !comment.trim()}
                  className="btn-press rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-500 disabled:opacity-50"
                >
                  Post comment
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Right column: triage panel (company/admin only) */}
        {isOwnerCompany && (
          <div className="rounded-lg border border-slate-800 p-6 sticky top-20">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-medium text-white">Triage</h2>
              <span className="text-xs text-slate-500 font-mono">Company view</span>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ReportStatus)}
                  className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Severity</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as Severity)}
                  className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white"
                >
                  {SEVERITY_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Reward ($)</label>
                <input
                  type="number"
                  min={0}
                  value={reward}
                  onChange={(e) => setReward(e.target.value)}
                  className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white"
                />
              </div>
            </div>
            {triageMsg && <p className="text-sm text-red-400 mt-3">{triageMsg}</p>}
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => saveTriage(false)}
                disabled={savingTriage}
                className="btn-press flex-1 rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-500 disabled:opacity-50"
              >
                Save
              </button>
              {report.rewardAmount != null && !report.paidAt && (
                <button
                  onClick={() => saveTriage(true)}
                  disabled={savingTriage}
                  className="btn-press flex-1 rounded-md border border-slate-700 px-4 py-2 text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                >
                  Mark as paid
                </button>
              )}
            </div>

            <div className="mt-5 border-t border-slate-800 pt-4">
              <label className="block text-sm text-slate-400 mb-1">
                Internal triage note{" "}
                {report.openTriageMode ? (
                  <span className="text-indigo-400">(shared with the hacker — Open Triage is on)</span>
                ) : (
                  <span className="text-slate-600">(visible only to your team)</span>
                )}
              </label>
              <form onSubmit={handleTriageNote} className="space-y-2">
                <textarea
                  rows={2}
                  value={triageNote}
                  onChange={(e) => setTriageNote(e.target.value)}
                  placeholder="e.g. Downgraded severity because the endpoint isn't externally reachable"
                  className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={postingNote || !triageNote.trim()}
                  className="w-full rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                >
                  Save internal note
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
