const HomePage = () => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4">
      <div className="text-center">
        <span className="text-6xl">🧠</span>
        <h1 className="mt-4 text-3xl font-bold text-slate-100">心灵驿站</h1>
        <p className="mt-2 text-lg text-slate-400">专业在线心理咨询服务平台</p>
        <div className="mt-8 flex gap-4 justify-center">
          <a
            href="/admin/login"
            className="rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 transition-colors"
          >
            管理后台
          </a>
          <a
            href="/admin/register"
            className="rounded-lg border border-slate-700 bg-slate-900 px-6 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
          >
            注册管理员
          </a>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
