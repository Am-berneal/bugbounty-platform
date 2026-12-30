import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <nav className="border-b border-slate-800 bg-black/80 backdrop-blur sticky top-0 z-10">
      <div className="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 font-semibold text-lg text-red-400">
          <span>🛡️</span> BugBounty
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <Link to="/programs" className="text-slate-300 hover:text-white">
            Programs
          </Link>
          {user?.role === "HACKER" && (
            <Link to="/my-reports" className="text-slate-300 hover:text-white">
              My Reports
            </Link>
          )}
          {user?.role === "COMPANY" && (
            <>
              <Link to="/dashboard" className="text-slate-300 hover:text-white">
                My Programs
              </Link>
              <Link to="/dashboard/reports" className="text-slate-300 hover:text-white">
                Triage
              </Link>
            </>
          )}
          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-slate-400">
                {user.name} <span className="text-slate-600">·</span>{" "}
                <span className="uppercase text-xs text-red-400">{user.role}</span>
              </span>
              <button
                onClick={() => {
                  logout();
                  navigate("/");
                }}
                className="rounded-md bg-slate-800 px-3 py-1.5 text-slate-200 hover:bg-slate-700"
              >
                Log out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className="rounded-md px-3 py-1.5 text-slate-200 hover:bg-slate-800">
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-md bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-500"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
