import { HashRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import HomePage from "./pages/HomePage";
import AdminLogin from "./pages/admin/Login";
import AdminRegister from "./pages/admin/Register";
import AdminLayout from "./components/AdminLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import { ToastProvider } from "./components/ToastContext";
import Dashboard from "./pages/admin/Dashboard";
import Counselors from "./pages/admin/Counselors";
import CounselorReview from "./pages/admin/CounselorReview";
import Courses from "./pages/admin/Courses";
import Orders from "./pages/admin/Orders";
import Reviews from "./pages/admin/Reviews";
import Agents from "./pages/admin/Agents";
import Venues from "./pages/admin/Venues";
import TimeSlots from "./pages/admin/TimeSlots";
import Messages from "./pages/admin/Messages";
import Feedbacks from "./pages/admin/Feedbacks";
import Settlements from "./pages/admin/Settlements";

function App() {
  return (
    <ToastProvider>
    <Router>
      <Routes>
        {/* Public pages */}
        <Route path="/" element={<HomePage />} />

        {/* Admin login / register */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/register" element={<AdminRegister />} />

        {/* Admin protected routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="counselors" element={<Counselors />} />
          <Route path="counselor-review" element={<CounselorReview />} />
          <Route path="courses" element={<Courses />} />
          <Route path="orders" element={<Orders />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="agents" element={<Agents />} />
          <Route path="venues" element={<Venues />} />
          <Route path="timeSlots" element={<TimeSlots />} />
          <Route path="messages" element={<Messages />} />
          <Route path="feedbacks" element={<Feedbacks />} />
          <Route path="settlements" element={<Settlements />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
    </ToastProvider>
  );
}

export default App;
