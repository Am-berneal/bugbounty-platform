import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../api/client";
import { Role } from "../types";

export default function Register() {
  const { register, loading } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>("HACKER");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await register({
        email,
        password,
        name,
        role,
        companyName: role === "COMPANY" ? companyName : undefined,
        website: role === "COMPANY" ? website : undefined,
      });
      navigate("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-lg border border-slate-800 p-8 animate-enter">
        <Link to="/" className="flex items-center gap-2 mb-6">
          <img src="/logo.webp" alt="BugBounty" className="h-10 w-auto object-contain" />
        </Link>

        <h1 className="text-2xl font-semibold text-white mb-1">Create your account</h1>
        <p className="text-sm text-slate-400 mb-6">Join as a security researcher or launch a bounty program for your team.</p>

        <div className="flex gap-2 mb-6">
          <button
            type="button"
            onClick={() => setRole("HACKER")}
            className={`btn-press flex-1 rounded-md py-2 text-sm font-semibold border transition-colors ${
              role === "HACKER" ? "bg-red-600 border-red-600 text-white" : "bg-black border-slate-700 text-slate-300"
            }`}
          >
            Hacker
          </button>
          <button
            type="button"
            onClick={() => setRole("COMPANY")}
            className={`btn-press flex-1 rounded-md py-2 text-sm font-semibold border transition-colors ${
              role === "COMPANY" ? "bg-red-600 border-red-600 text-white" : "bg-black border-slate-700 text-slate-300"
            }`}
          >
            Company
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Name</label>
            <input
              required
              placeholder="Alex Rivera"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          {role === "COMPANY" && (
            <>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Company name</label>
                <input
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Website (optional)</label>
                <input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            </>
          )}
          <div>
            <label className="block text-sm text-slate-400 mb-1">Email</label>
            <input
              type="email"
              required
              placeholder="alex@domain.io"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-md bg-black border border-slate-700 px-3 py-2 pr-10 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-xs"
                tabIndex={-1}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="btn-press w-full rounded-md bg-red-600 px-4 py-2.5 font-medium text-white hover:bg-red-500 disabled:opacity-50"
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        <div className="border-t border-slate-800 mt-6 pt-4 text-center">
          <p className="text-sm text-slate-400">
            Already have an account?{" "}
            <Link to="/login" className="text-white font-semibold underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
