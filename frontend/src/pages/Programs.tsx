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
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-semibold text-white mb-6">Active programs</h1>
      {loading && <p className="text-slate-400">Loading...</p>}
      {error && <p className="text-red-400">{error}</p>}
      {!loading && programs.length === 0 && (
        <p className="text-slate-400">No active programs yet. Check back soon.</p>
      )}
      <div className="grid gap-4">
        {programs.map((p) => (
          <Link
            key={p.id}
            to={`/programs/${p.id}`}
            className="block rounded-lg border border-slate-800 p-5 hover:border-red-600 transition-colors"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium text-white">{p.title}</h2>
              <span className="text-red-400 font-medium text-sm">
                ${p.minReward} – ${p.maxReward}
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-1">{p.companyName}</p>
            <p className="text-slate-300 mt-2 line-clamp-2">{p.description}</p>
            <p className="text-xs text-slate-500 mt-2">Scope: {p.scope}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
