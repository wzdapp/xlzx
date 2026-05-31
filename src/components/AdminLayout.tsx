import { useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { logout } from "../utils/cloudbase";

const menuItems = [
  { path: "/admin", label: "数据看板", icon: "📊" },
  { path: "/admin/counselors", label: "咨询师管理", icon: "👨‍⚕️" },
  { path: "/admin/counselor-review", label: "咨询师审核", icon: "✅" },
  { path: "/admin/courses", label: "课程管理", icon: "📚" },
  { path: "/admin/orders", label: "订单管理", icon: "📋" },
  { path: "/admin/settlements", label: "结算管理", icon: "💰" },
  { path: "/admin/reviews", label: "评价管理", icon: "⭐" },
  { path: "/admin/agents", label: "代理管理", icon: "🤝" },
  { path: "/admin/venues", label: "场地管理", icon: "🏢" },
  { path: "/admin/timeSlots", label: "时间段管理", icon: "🕐" },
  { path: "/admin/messages", label: "消息管理", icon: "💬" },
  { path: "/admin/feedbacks", label: "反馈管理", icon: "📝" },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // Even if logout API fails, redirect to login page
    } finally {
      setLoggingOut(false);
      navigate("/admin/login");
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-slate-800 bg-slate-900 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-3 border-b border-slate-800 px-5">
          <span className="text-xl">🧠</span>
          <span className="text-base font-semibold tracking-wide">心灵驿站管理</span>
        </div>

        <nav className="flex-1 overflow-y-auto custom-scrollbar px-3 py-4">
          {menuItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <button
                key={item.path}
                onClick={() => {
                  navigate(item.path);
                  setSidebarOpen(false);
                }}
                className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                  isActive
                    ? "bg-emerald-500/10 text-emerald-400 font-medium"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
          >
            <span>🚪</span>
            <span>{loggingOut ? "退出中..." : "退出登录"}</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-16 items-center justify-between border-b border-slate-800 bg-slate-900 px-4 lg:px-6">
          <button
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 lg:hidden"
            onClick={() => setSidebarOpen(true)}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-400">管理后台</span>
            <div className="h-8 w-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-xs text-emerald-400 font-medium">
              A
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto custom-scrollbar bg-slate-950 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
