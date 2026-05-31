import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login } from "../../utils/cloudbase";
import { useToast } from "../../components/ToastContext";

export default function AdminLogin() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setError("请填写用户名和密码");
      toast("请填写用户名和密码", "warning");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await login(username, password);
      toast("登录成功", "success");
      navigate("/admin", { replace: true });
    } catch (_e: unknown) {
      const msg = _e instanceof Error ? _e.message : "登录失败，请检查用户名和密码";
      setError(msg);
      toast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <div className="mb-8 text-center">
          <span className="text-4xl">🧠</span>
          <h1 className="mt-3 text-xl font-bold text-slate-100">心灵驿站</h1>
          <p className="mt-1 text-sm text-slate-400">管理后台登录</p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm text-slate-400">用户名</label>
            <input
              type="text"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(""); }}
              placeholder="请输入用户名"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition-colors focus:border-emerald-500"
              autoFocus
              disabled={loading}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm text-slate-400">密码</label>
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              placeholder="请输入密码"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition-colors focus:border-emerald-500"
              disabled={loading}
              onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(e); }}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "登录中..." : "登录"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-600">
          没有账号？{" "}
          <Link to="/admin/register" className="text-emerald-400 hover:underline">
            注册管理员
          </Link>
        </p>
      </div>
    </div>
  );
}
