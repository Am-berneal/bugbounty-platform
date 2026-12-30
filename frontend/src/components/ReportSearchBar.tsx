import { FormEvent, useState } from "react";
import { api } from "../api/client";
import { Report } from "../types";

interface SearchResponse {
  interpreted: string[];
  results: Report[];
}

export default function ReportSearchBar({
  onResults,
  onClear,
}: {
  onResults: (results: Report[], interpreted: string[]) => void;
  onClear: () => void;
}) {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [interpreted, setInterpreted] = useState<string[]>([]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!q.trim()) {
      onClear();
      setInterpreted([]);
      return;
    }
    setLoading(true);
    try {
      const data = await api<SearchResponse>(`/reports/search?q=${encodeURIComponent(q)}`);
      setInterpreted(data.interpreted);
      onResults(data.results, data.interpreted);
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setQ("");
    setInterpreted([]);
    onClear();
  }

  return (
    <div className="mb-6">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder='Try: severity:critical unpaid  ·  status:submitted older than 7 days  ·  sql injection'
          className="flex-1 rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-slate-800 px-4 py-2 text-sm text-slate-200 hover:bg-slate-700 disabled:opacity-50"
        >
          Search
        </button>
        {interpreted.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-400 hover:bg-slate-800"
          >
            Clear
          </button>
        )}
      </form>
      {interpreted.length > 0 && (
        <p className="text-xs text-slate-500 mt-2">Interpreted as: {interpreted.join(" · ")}</p>
      )}
    </div>
  );
}
