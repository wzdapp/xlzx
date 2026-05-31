import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { checkLogin } from "../utils/cloudbase";

interface Props {
  children: React.ReactNode;
}

export default function ProtectedRoute({ children }: Props) {
  const [authState, setAuthState] = useState<{
    loading: boolean;
    isLoggedIn: boolean;
  }>({ loading: true, isLoggedIn: false });

  useEffect(() => {
    checkLogin()
      .then((r) => {
        setAuthState({ loading: false, isLoggedIn: r.isLoggedIn });
      })
      .catch((err) => {
        console.error("[ProtectedRoute] 登录检查失败:", err);
        setAuthState({ loading: false, isLoggedIn: false });
      });
  }, []);

  if (authState.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
      </div>
    );
  }

  if (!authState.isLoggedIn) {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}
