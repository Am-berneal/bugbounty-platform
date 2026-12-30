import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { Program } from "../types";
import { ProgramStatusBadge } from "../components/Badges";
import NotificationsBell from "../components/NotificationsBell";

export default function CompanyDashboard() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scope, setScope] = useState("");
  const [outOfScope, setOutOfScope] = useState("");
  const [minReward, setMinReward] = useState("100");
  const [maxReward, setMaxReward] = useState("1000");
  const [dependencyManifest, setDependencyManifest] = useState("");
  const [openTriageMode, setOpenTriageMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function load() {
    setLoading(true);
    api<Program[]>("/programs?mine=true")
      .then(setPrograms)
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api("/programs", {
        method: "POST",
        body: {
          title,
          description,
          scope,
          outOfScope: outOfScope || undefined,
          minReward: Number(minReward),
          maxReward: Number(maxReward),
          status: "ACTIVE",
          dependencyManifest: dependencyManifest || undefined,
          openTriageMode,
        },
      });
      setTitle("");
      setDescription("");
      setScope("");
      setOutOfScope("");
      setMinReward("100");
      setMaxReward("1000");
      setDependencyManifest("");
      setOpenTriageMode(false);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleStatus(p: Program) {
    const next = p.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    await api(`/programs/${p.id}`, { method: "PATCH", body: { status: next } });
    load();
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-white">My programs</h1>
        <div className="flex items-center gap-3">
          <NotificationsBell />
          <button
            onClick={() => setShowForm((v) => !v)}
            className="rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-500"
          >
            {showForm ? "Cancel" : "New program"}
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="space-y-4 mb-8 rounded-lg border border-slate-800 p-5">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Description</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Scope (e.g. domains, apps)</label>
            <input
              required
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Out of scope (optional)</label>
            <input
              value={outOfScope}
              onChange={(e) => setOutOfScope(e.target.value)}
              className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-white"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Min reward ($)</label>
              <input
                type="number"
                min={0}
                value={minReward}
                onChange={(e) => setMinReward(e.target.value)}
                className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Max reward ($)</label>
              <input
                type="number"
                min={0}
                value={maxReward}
                onChange={(e) => setMaxReward(e.target.value)}
                className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">
              Dependency manifest (optional) — paste a package.json or "name@version" lines
            </label>
            <textarea
              rows={3}
              value={dependencyManifest}
              onChange={(e) => setDependencyManifest(e.target.value)}
              placeholder='{"dependencies": {"multer": "2.0.0", "express": "5.1.0"}}'
              className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-white font-mono text-sm"
            />
            <p className="text-xs text-slate-600 mt-1">
              Powers known-vulnerability cross-referencing (USP 1) and cross-program blast-radius alerts (USP 3).
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={openTriageMode}
              onChange={(e) => setOpenTriageMode(e.target.checked)}
              className="rounded border-slate-700 bg-slate-900"
            />
            Open Triage mode — share internal triage notes with the reporting hacker
          </label>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-500 disabled:opacity-50"
          >
            {submitting ? "Creating..." : "Create program"}
          </button>
        </form>
      )}

      {loading && <p className="text-slate-400">Loading...</p>}
      {!loading && programs.length === 0 && (
        <p className="text-slate-400">You haven't created any programs yet.</p>
      )}
      <div className="grid gap-3">
        {programs.map((p) => (
          <div key={p.id} className="rounded-lg border border-slate-800 p-4">
            <div className="flex items-center justify-between">
              <Link to={`/programs/${p.id}`} className="font-medium text-white hover:text-red-400">
                {p.title}
              </Link>
              <div className="flex items-center gap-3">
                <ProgramStatusBadge value={p.status} />
                {p.openTriageMode && (
                  <span className="rounded-full px-2 py-0.5 text-xs font-medium bg-indigo-900 text-indigo-300">
                    Open Triage
                  </span>
                )}
                <button
                  onClick={() => toggleStatus(p)}
                  className="text-xs text-slate-400 hover:text-white underline"
                >
                  {p.status === "ACTIVE" ? "Pause" : "Activate"}
                </button>
              </div>
            </div>
            <p className="text-sm text-slate-400 mt-1">
              {p.reportCount ?? 0} report{p.reportCount === 1 ? "" : "s"} · ${p.minReward}–${p.maxReward}
              {p.dependencyManifest && <> · tracking dependencies</>}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
