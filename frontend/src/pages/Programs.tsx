import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { Program } from "../types";

export default function Programs() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Program[]>("/programs", { auth: false })
      .then(setPrograms)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 animate-enter">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-white">Active programs</h1>
        <p className="text-slate-400 text-sm mt-1">Public bounty scopes with transparent reward ranges and triage tracking.</p>
      </div>
      {loading && (
        <div className="grid gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-lg border border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="skeleton h-5 w-1/3" />
                <div className="skeleton h-5 w-24" />
              </div>
              <div className="skeleton h-3 w-1/4" />
              <div className="skeleton h-3 w-2/3" />
            </div>
          ))}
        </div>
      )}
      {error && <p className="text-red-400 animate-toast">{error}</p>}
      {!loading && programs.length === 0 && (
        <p className="text-slate-400 animate-fade-in">No active programs yet. Check back soon.</p>
      )}
      <div className="grid gap-4">
        {programs.map((p) => (
          <Link
            key={p.id}
            to={`/programs/${p.id}`}
            className="card-interactive stagger-item block rounded-lg border border-slate-800 p-5 hover:border-red-600"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium text-white">{p.title}</h2>
              <span className="text-red-400 font-semibold">
                ${p.minReward.toLocaleString()} – ${p.maxReward.toLocaleString()}
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-1">{p.companyName}</p>
            <p className="text-slate-300 mt-2 line-clamp-2">{p.description}</p>
            <p className="text-xs text-slate-500 mt-3 border-t border-slate-800 pt-2 font-mono">Scope: {p.scope}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
