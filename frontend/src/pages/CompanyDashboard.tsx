import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { Program } from "../types";
import { ProgramStatusBadge } from "../components/Badges";
import NotificationsBell from "../components/NotificationsBell";
import { useAuth } from "../context/AuthContext";

function dependencyCount(manifest?: string | null): number {
  if (!manifest) return 0;
  try {
    const parsed = JSON.parse(manifest);
    const buckets = [parsed.dependencies, parsed.devDependencies].filter(
      (b) => b && typeof b === "object" && !Array.isArray(b)
    );
    if (buckets.length) return buckets.reduce((sum, b) => sum + Object.keys(b).length, 0);
    return Object.keys(parsed).length;
  } catch {
    return manifest.split(/\r?\n/).filter((l) => l.trim()).length;
  }
}

export default function CompanyDashboard() {
  const { user } = useAuth();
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
    <div className="max-w-4xl mx-auto px-4 py-10 animate-enter">
      <div className="flex items-start justify-between mb-2 flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold text-white">Your programs</h1>
          <p className="text-slate-400 text-sm mt-1">
            Manage {user?.name ? `${user.name}'s` : "your"} bug bounty scopes, dependency manifests, and Open Triage
            visibility.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <NotificationsBell />
          <button
            onClick={() => setShowForm((v) => !v)}
            className="btn-press rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-500 inline-flex items-center gap-1.5"
          >
            <span className={`inline-block transition-transform duration-300 ${showForm ? "rotate-45" : "rotate-0"}`}>+</span>
            {showForm ? "Cancel" : "New program"}
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="animate-scale-in space-y-4 mt-6 mb-8 rounded-lg border border-slate-800 p-5">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Description</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Scope (e.g. domains, apps)</label>
            <input
              required
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Out of scope (optional)</label>
            <input
              value={outOfScope}
              onChange={(e) => setOutOfScope(e.target.value)}
              className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-red-500"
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
                className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Max reward ($)</label>
              <input
                type="number"
                min={0}
                value={maxReward}
                onChange={(e) => setMaxReward(e.target.value)}
                className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-red-500"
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
              className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white font-mono text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-red-500"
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
              className="rounded border-slate-700 bg-black"
            />
            Open Triage mode — share internal triage notes with the reporting hacker
          </label>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="btn-press rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-500 disabled:opacity-50"
          >
            {submitting ? "Creating..." : "Create program"}
          </button>
        </form>
      )}

      {loading && (
        <div className="grid gap-3 mt-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-lg border border-slate-800 p-5 space-y-3">
              <div className="skeleton h-5 w-1/3" />
              <div className="skeleton h-3 w-2/3" />
              <div className="skeleton h-3 w-1/2" />
            </div>
          ))}
        </div>
      )}
      {!loading && programs.length === 0 && (
        <p className="text-slate-400 mt-6 animate-fade-in">You haven't created any programs yet.</p>
      )}
      <div className="grid gap-3 mt-6">
        {programs.map((p) => (
          <div key={p.id} className="card-interactive stagger-item rounded-lg border border-slate-800 p-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Link
                  to={`/programs/${p.id}`}
                  className="font-semibold text-white hover:text-red-400 transition-colors text-lg"
                >
                  {p.title}
                </Link>
                <ProgramStatusBadge value={p.status} />
                {p.openTriageMode && (
                  <span className="rounded-full px-2 py-0.5 text-xs font-medium border border-red-700 text-red-400">
                    Open Triage
                  </span>
                )}
              </div>
              <span className="text-red-400 font-semibold text-lg">
                ${p.minReward.toLocaleString()} – ${p.maxReward.toLocaleString()}
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1.5 font-mono">
              {p.reportCount ?? 0} report{p.reportCount === 1 ? "" : "s"} · {p.scope}
            </p>
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-800">
              <p className="text-xs text-slate-600 font-mono">
                {p.dependencyManifest
                  ? `Manifest: package.json · ${dependencyCount(p.dependencyManifest)} dependencies`
                  : "No dependency manifest set"}
              </p>
              <button
                onClick={() => toggleStatus(p)}
                className="text-xs text-slate-400 hover:text-white underline transition-colors"
              >
                {p.status === "ACTIVE" ? "Pause" : "Activate"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
