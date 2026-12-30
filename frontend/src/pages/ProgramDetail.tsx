import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { AnalysisPreview, Program, Responsiveness, Severity } from "../types";
import { useAuth } from "../context/AuthContext";
import { ProgramStatusBadge, ScopeBadge, ResponsivenessBadge } from "../components/Badges";

export default function ProgramDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [program, setProgram] = useState<Program | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState("");
  const [severity, setSeverity] = useState<Severity>("MEDIUM");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [severityTouched, setSeverityTouched] = useState(false);

  const [preview, setPreview] = useState<AnalysisPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [responsiveness, setResponsiveness] = useState<Responsiveness | null>(null);

  useEffect(() => {
    if (!id) return;
    api<Program>(`/programs/${id}`, { auth: false })
      .then(setProgram)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    // USP 2 (aggregated) — public responsiveness/trust score for this program.
    api<Responsiveness>(`/programs/${id}/responsiveness`, { auth: false })
      .then(setResponsiveness)
      .catch(() => {});
  }, [id]);

  // Debounced live analysis (duplicate check, severity suggestion, scope check,
  // quality score) as the hacker types — all computed locally on the backend.
  useEffect(() => {
    if (!showForm || !id) return;
    if (!title && !description && !steps) {
      setPreview(null);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPreviewLoading(true);
      api<AnalysisPreview>("/analyze/report-preview", {
        method: "POST",
        body: { programId: id, title, description, stepsToReproduce: steps },
      })
        .then((p) => {
          setPreview(p);
          if (!severityTouched && p.suggestedSeverity !== "NONE") {
            setSeverity(p.suggestedSeverity);
          }
        })
        .catch(() => {})
        .finally(() => setPreviewLoading(false));
    }, 600);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, steps, showForm, id]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await api("/reports", {
        method: "POST",
        body: { programId: id, title, description, stepsToReproduce: steps, severity },
      });
      setSubmitted(true);
      setShowForm(false);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading)
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 space-y-5">
        <div className="skeleton h-4 w-32" />
        <div className="rounded-lg border border-slate-800 p-6 space-y-3">
          <div className="skeleton h-7 w-1/2" />
          <div className="skeleton h-4 w-1/3" />
        </div>
        <div className="rounded-lg border border-slate-800 p-6 space-y-2">
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-5/6" />
        </div>
      </div>
    );
  if (error) return <div className="max-w-3xl mx-auto px-4 py-10 text-red-400">{error}</div>;
  if (!program) return null;

  const scopeItems = program.scope.split(",").map((s) => s.trim()).filter(Boolean);
  const outOfScopeItems = (program.outOfScope ?? "").split(",").map((s) => s.trim()).filter(Boolean);

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 animate-enter">
      <Link to="/programs" className="text-sm text-slate-400 hover:text-white transition-colors">
        ← Back to Active programs
      </Link>

      <div className="mt-4 rounded-lg border border-slate-800 p-6 transition-colors">
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-2xl font-semibold text-white">{program.title}</h1>
            <p className="text-slate-400 mt-1">{program.companyName}</p>
          </div>
          <div className="flex items-center gap-2">
            <ProgramStatusBadge value={program.status} />
            {program.openTriageMode && (
              <span className="rounded-full px-2 py-0.5 text-xs font-medium border border-red-700 text-red-400">
                Open Triage
              </span>
            )}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between flex-wrap gap-3">
          <div>
            <p className="text-xs text-slate-500">Reward range</p>
            <p className="text-red-400 font-semibold text-xl">
              ${program.minReward.toLocaleString()} – ${program.maxReward.toLocaleString()}
            </p>
          </div>
          {responsiveness && responsiveness.totalReports > 0 && <ResponsivenessBadge score={responsiveness.score} />}
        </div>
        {program.openTriageMode && (
          <p className="text-xs text-red-300/80 mt-3">
            This program runs Open Triage: internal triage notes on your reports are shared with you, not just status
            changes.
          </p>
        )}
      </div>

      <div className="mt-5 rounded-lg border border-slate-800 p-6">
        <h2 className="text-lg font-semibold text-white mb-2">Description</h2>
        <p className="text-slate-300 whitespace-pre-wrap">{program.description}</p>
      </div>

      <div className="mt-5 grid sm:grid-cols-2 gap-5">
        <div className="rounded-lg border border-slate-800 p-6">
          <h2 className="text-lg font-semibold text-white mb-3">Scope</h2>
          <div className="space-y-2">
            {scopeItems.map((s, i) => (
              <div
                key={i}
                className="rounded-md border border-slate-800 bg-slate-900/40 px-3 py-2 text-sm text-slate-200 font-mono transition-all duration-150 hover:border-red-700 hover:translate-x-1"
              >
                {s}
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 p-6">
          <h2 className="text-lg font-semibold text-white mb-3">Out of scope</h2>
          {outOfScopeItems.length > 0 ? (
            <ul className="space-y-2 text-sm text-slate-400">
              {outOfScopeItems.map((s, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-slate-600">⊘</span>
                  {s}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Nothing explicitly excluded.</p>
          )}
        </div>
      </div>

      <div className="mt-8">
        {submitted ? (
          <div className="animate-toast rounded-md bg-red-900/40 border border-red-700 p-4 text-red-300">
            Report submitted! Track it from{" "}
            <button onClick={() => navigate("/my-reports")} className="underline">
              My Reports
            </button>
            .
          </div>
        ) : !user ? (
          <p className="text-slate-400">
            <button onClick={() => navigate("/login")} className="text-red-400 underline">
              Log in
            </button>{" "}
            as a hacker to submit a report for this program.
          </p>
        ) : user.role !== "HACKER" ? (
          <p className="text-slate-500 text-sm">Only hacker accounts can submit reports.</p>
        ) : program.status !== "ACTIVE" ? (
          <p className="text-slate-500 text-sm">This program is not currently accepting reports.</p>
        ) : !showForm ? (
          <button
            onClick={() => setShowForm(true)}
            className="btn-press rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-500"
          >
            + Submit a report
          </button>
        ) : (
          <div className="animate-enter">
            <div className="flex items-center justify-between mb-3">
              <button
                onClick={() => setShowForm(true)}
                className="rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-500 cursor-default"
              >
                + Submit a report
              </button>
              <p className="text-xs text-slate-500">Pre-submission checks run automatically as you type</p>
            </div>
            <form onSubmit={handleSubmit} className="animate-scale-in grid lg:grid-cols-2 gap-5 items-start">
              <div className="rounded-lg border border-slate-800 p-6 space-y-4 transition-shadow hover:shadow-lg hover:shadow-red-950/20">
                <h2 className="text-lg font-medium text-white">New vulnerability report</h2>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Title</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Severity</label>
                  <select
                    value={severity}
                    onChange={(e) => {
                      setSeverityTouched(true);
                      setSeverity(e.target.value as Severity);
                    }}
                    className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                  {preview && preview.suggestedSeverity !== "NONE" && (
                    <p className="text-xs text-slate-500 mt-1">
                      Suggested from your text: <span className="text-red-400">{preview.suggestedSeverity}</span>
                      {preview.matchedSeverityKeywords.length > 0 && (
                        <> (matched: {preview.matchedSeverityKeywords.slice(0, 3).join(", ")})</>
                      )}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Description</label>
                  <textarea
                    required
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Steps to reproduce</label>
                  <textarea
                    required
                    rows={4}
                    value={steps}
                    onChange={(e) => setSteps(e.target.value)}
                    className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-red-500 font-mono text-sm"
                  />
                </div>
                {submitError && <p className="text-red-400 text-sm">{submitError}</p>}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-press rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-500 disabled:opacity-50"
                  >
                    {submitting ? "Submitting..." : "Submit report"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="btn-press rounded-md border border-slate-700 px-4 py-2 text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-medium text-white">Automated checks</h3>
                  <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium border border-red-700 text-red-400">
                    <span
                      className={`h-1.5 w-1.5 rounded-full bg-red-500 ${previewLoading ? "animate-spin-slow" : "animate-pulse-ring"}`}
                    />
                    {previewLoading ? "Updating..." : "Live"}
                  </span>
                </div>
                {!preview && <p className="text-sm text-slate-500">Start typing to see duplicate, scope, and quality checks.</p>}
                {preview && (
                  <>
                    <div className="flex gap-2">
                      <ScopeBadge value={preview.scope.verdict} />
                    </div>
                    {preview.duplicate && (
                      <div className="animate-scale-in rounded-md bg-amber-900/30 border border-amber-700 p-3 text-amber-300 text-sm">
                        <p className="font-medium mb-0.5">Possible duplicate detected</p>
                        Matches existing report{" "}
                        <Link to={`/reports/${preview.duplicate.id}`} className="underline" target="_blank">
                          {preview.duplicate.title}
                        </Link>{" "}
                        ({Math.round(preview.duplicate.score * 100)}% similar, {preview.duplicate.status}).
                      </div>
                    )}
                    {preview.scope.verdict !== "IN_SCOPE" && preview.scope.mentionedDomains.length > 0 && (
                      <p className="text-xs text-slate-400">{preview.scope.reason}</p>
                    )}
                    {preview.knownAdvisory && (
                      <div className="animate-scale-in rounded-md bg-red-600 p-3 text-sm text-white">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold">⚠ Known vulnerability match</span>
                          {preview.knownAdvisory.cveId && (
                            <span className="font-mono text-xs">{preview.knownAdvisory.cveId}</span>
                          )}
                        </div>
                        <p className="text-red-50/90">
                          Matches advisory for <span className="font-mono">{preview.knownAdvisory.packageName}</span>:{" "}
                          {preview.knownAdvisory.title}. It'll be auto-flagged for the triager
                          {preview.knownAdvisory.confidence === "text-mention" ? " (inferred from your text)" : ""}.
                        </p>
                      </div>
                    )}
                    {preview.roadmapNote && (
                      <div className="rounded-md bg-slate-800/60 border border-slate-700 p-3 text-xs text-slate-400 whitespace-pre-wrap">
                        <p className="text-slate-300 mb-1 font-medium">ⓘ Upstream roadmap context</p>
                        {preview.roadmapNote}
                      </div>
                    )}
                    {preview.quality && (
                      <div className="text-xs text-slate-400">
                        <p className="text-slate-300 mb-1 font-medium">Quality-improvement tips</p>
                        {preview.quality.flags.length === 0 ? (
                          <p className="text-emerald-400">✓ Looks solid — no issues flagged.</p>
                        ) : (
                          <ul className="space-y-0.5">
                            {preview.quality.flags.map((f, i) => (
                              <li key={i}>• {f}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
