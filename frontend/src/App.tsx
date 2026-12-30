import { Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Programs from "./pages/Programs";
import ProgramDetail from "./pages/ProgramDetail";
import MyReports from "./pages/MyReports";
import ReportDetail from "./pages/ReportDetail";
import CompanyDashboard from "./pages/CompanyDashboard";
import CompanyReports from "./pages/CompanyReports";

export default function App() {
  const location = useLocation();
  const hideNavbar = location.pathname === "/login" || location.pathname === "/register";

  return (
    <div className="min-h-screen bg-black">
      {!hideNavbar && <Navbar />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/programs" element={<Programs />} />
        <Route path="/programs/:id" element={<ProgramDetail />} />
        <Route
          path="/my-reports"
          element={
            <ProtectedRoute role="HACKER">
              <MyReports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reports/:id"
          element={
            <ProtectedRoute>
              <ReportDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute role="COMPANY">
              <CompanyDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/reports"
          element={
            <ProtectedRoute role="COMPANY">
              <CompanyReports />
            </ProtectedRoute>
          }
        />
      </Routes>
    </div>
  );
}
