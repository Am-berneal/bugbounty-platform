import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="max-w-5xl mx-auto px-4 py-20 text-center animate-enter">
      <h1 className="text-4xl sm:text-5xl font-bold text-white mb-4">
        Find bugs. Get paid. <span className="text-red-400">Ship safer software.</span>
      </h1>
      <p className="text-slate-400 max-w-2xl mx-auto mb-10 text-lg">
        A transparent bug bounty marketplace connecting security-conscious companies with vetted
        ethical hackers — built for clear scope rules, automated triage assist, and fast payouts.
      </p>
      <div className="flex items-center justify-center gap-4">
        <Link
          to="/programs"
          className="btn-press rounded-md bg-red-600 px-5 py-2.5 font-medium text-white hover:bg-red-500"
        >
          Browse programs
        </Link>
        {!user && (
          <Link
            to="/register"
            className="btn-press rounded-md border border-slate-700 px-5 py-2.5 font-medium text-slate-200 hover:bg-slate-800"
          >
            Get started
          </Link>
        )}
      </div>

      <div className="grid sm:grid-cols-3 gap-6 mt-20 text-left">
        <div className="card-interactive stagger-item rounded-lg border border-slate-800 p-5">
          <div className="text-2xl mb-2">🏢</div>
          <h3 className="font-semibold text-white mb-1">For companies</h3>
          <p className="text-slate-400 text-sm">
            Launch a program with your scope and reward ranges, then triage incoming reports.
          </p>
        </div>
        <div className="card-interactive stagger-item rounded-lg border border-slate-800 p-5">
          <div className="text-2xl mb-2">🕵️</div>
          <h3 className="font-semibold text-white mb-1">For hackers</h3>
          <p className="text-slate-400 text-sm">
            Browse active programs, submit findings with reproduction steps, and track payouts.
          </p>
        </div>
        <div className="card-interactive stagger-item rounded-lg border border-slate-800 p-5">
          <div className="text-2xl mb-2">💬</div>
          <h3 className="font-semibold text-white mb-1">Clear workflow</h3>
          <p className="text-slate-400 text-sm">
            Every report has a status, severity, reward, and a comment thread for back-and-forth.
          </p>
        </div>
      </div>
    </div>
  );
}
