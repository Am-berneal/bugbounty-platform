import { useEffect, useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../api/client";
import { Report } from "../types";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `pb-1 border-b-2 transition-colors duration-150 inline-flex items-center gap-1.5 ${
    isActive ? "border-red-500 text-white" : "border-transparent text-slate-300 hover:text-white hover:border-slate-700"
  }`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [reportCount, setReportCount] = useState<number | null>(null);

  useEffect(() => {
    if (!user) {
      setReportCount(null);
      return;
    }
    api<Report[]>("/reports")
      .then((rows) => setReportCount(rows.length))
      .catch(() => setReportCount(null));
  }, [user]);

  return (
    <nav className="border-b border-slate-800 bg-black/80 backdrop-blur sticky top-0 z-10">
      <div className="max-w-6xl mx-auto flex items-center justify-between px-4 py-2">
        <Link to="/" className="flex items-center transition-transform duration-300 ease-out hover:scale-105 hover:-rotate-1">
          <img src="/logo.webp" alt="BugBounty" className="h-24 w-auto object-contain" />
        </Link>
        <div className="flex items-center gap-5 text-sm">
          <NavLink to="/programs" className={navLinkClass}>
            Programs
          </NavLink>
          {user?.role === "HACKER" && (
            <NavLink to="/my-reports" className={navLinkClass}>
              My Reports
              {reportCount != null && reportCount > 0 && (
                <span className="rounded-full bg-red-600 text-white text-xs font-semibold px-1.5 py-0.5 leading-none animate-fade-in">
                  {reportCount}
                </span>
              )}
            </NavLink>
          )}
          {user?.role === "COMPANY" && (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>
                My Programs
              </NavLink>
              <NavLink to="/dashboard/reports" className={navLinkClass}>
                Triage Queue
                {reportCount != null && reportCount > 0 && (
                  <span className="rounded-full bg-red-600 text-white text-xs font-semibold px-1.5 py-0.5 leading-none animate-fade-in">
                    {reportCount}
                  </span>
                )}
              </NavLink>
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
                className="btn-press rounded-md bg-slate-800 px-3 py-1.5 text-slate-200 hover:bg-slate-700"
              >
                Log out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="btn-press rounded-md px-3 py-1.5 text-slate-200 hover:bg-slate-800"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="btn-press rounded-md bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-500"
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
