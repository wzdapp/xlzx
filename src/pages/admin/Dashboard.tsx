import { useState, useEffect, useCallback } from "react";
import { getDb, ENV_ID } from "../../utils/cloudbase";
import { LoadingSpinner } from "../../components/AdminUI";
import { useToast } from "../../components/ToastContext";

interface StatCard {
  label: string;
  value: string;
  icon: string;
  color: string;
}

interface RecentOrder {
  _id: string;
  orderNo: string;
  itemTitle: string;
  price: number;
  status: string;
  type: string;
  createTime: string;
}

const statusMap: Record<string, string> = {
  pending: "待支付", paid: "已支付", confirmed: "已确认",
  completed: "已完成", cancelled: "已取消", refunded: "已退款",
};
const statusColor: Record<string, string> = {
  pending: "bg-yellow-500/10 text-yellow-400",
  paid: "bg-blue-500/10 text-blue-400",
  confirmed: "bg-emerald-500/10 text-emerald-400",
  completed: "bg-slate-500/10 text-slate-400",
  cancelled: "bg-red-500/10 text-red-400",
  refunded: "bg-orange-500/10 text-orange-400",
};

export default function Dashboard() {
  const [stats, setStats] = useState<StatCard[]>([
    { label: "咨询师", value: "-", icon: "👨‍⚕️", color: "from-blue-500/20 to-blue-600/10 border-blue-500/20" },
    { label: "课程总数", value: "-", icon: "📚", color: "from-purple-500/20 to-purple-600/10 border-purple-500/20" },
    { label: "订单总数", value: "-", icon: "📋", color: "from-emerald-500/20 to-emerald-600/10 border-emerald-500/20" },
    { label: "评价总数", value: "-", icon: "⭐", color: "from-amber-500/20 to-amber-600/10 border-amber-500/20" },
    { label: "代理总数", value: "-", icon: "🤝", color: "from-cyan-500/20 to-cyan-600/10 border-cyan-500/20" },
    { label: "反馈总数", value: "-", icon: "📝", color: "from-pink-500/20 to-pink-600/10 border-pink-500/20" },
  ]);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const loadData = useCallback(async () => {
    try {
      const db = getDb();

      // Count all collections safely
      const counts = await Promise.allSettled([
        db.collection("counselors").count(),
        db.collection("courses").count(),
        db.collection("video_courses").count(),
        db.collection("orders").count(),
        db.collection("reviews").count(),
        db.collection("agents").count(),
        db.collection("feedbacks").count(),
      ]);

      const getCount = (result: PromiseSettledResult<{ total: number }>) =>
        result.status === "fulfilled" ? (result.value.total || 0) : 0;

      setStats([
        { label: "咨询师", value: String(getCount(counts[0])), icon: "👨‍⚕️", color: "from-blue-500/20 to-blue-600/10 border-blue-500/20" },
        { label: "课程总数", value: String(getCount(counts[1]) + getCount(counts[2])), icon: "📚", color: "from-purple-500/20 to-purple-600/10 border-purple-500/20" },
        { label: "订单总数", value: String(getCount(counts[3])), icon: "📋", color: "from-emerald-500/20 to-emerald-600/10 border-emerald-500/20" },
        { label: "评价总数", value: String(getCount(counts[4])), icon: "⭐", color: "from-amber-500/20 to-amber-600/10 border-amber-500/20" },
        { label: "代理总数", value: String(getCount(counts[5])), icon: "🤝", color: "from-cyan-500/20 to-cyan-600/10 border-cyan-500/20" },
        { label: "反馈总数", value: String(getCount(counts[6])), icon: "📝", color: "from-pink-500/20 to-pink-600/10 border-pink-500/20" },
      ]);

      // Recent orders
      try {
        const ordersR = await db.collection("orders").orderBy("createTime", "desc").limit(10).get();
        setRecentOrders((ordersR.data || []) as RecentOrder[]);
      } catch {
        setRecentOrders([]);
      }
    } catch (e) {
      console.error("Dashboard load error:", e);
      toast("数据加载失败，请检查网络连接", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { loadData(); }, [loadData]);

  if (loading) return <LoadingSpinner />;

  // Revenue calc
  const totalRevenue = recentOrders
    .filter((o) => o.status === "paid" || o.status === "completed" || o.status === "confirmed")
    .reduce((sum, o) => sum + (o.price || 0), 0);
  const pendingRevenue = recentOrders
    .filter((o) => o.status === "pending")
    .reduce((sum, o) => sum + (o.price || 0), 0);

  return (
    <div>
      <h2 className="mb-6 text-lg font-bold text-slate-100">数据看板</h2>

      {/* Stats cards */}
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-xl border border-slate-800 bg-gradient-to-br ${s.color} p-4`}>
            <div className="flex items-center justify-between">
              <span className="text-xl">{s.icon}</span>
              <span className="text-xl font-bold text-slate-100">{s.value}</span>
            </div>
            <p className="mt-2 text-xs text-slate-400">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Revenue summary */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs text-slate-500">已入账收入（最近一周）</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">¥{totalRevenue.toFixed(2)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs text-slate-500">待支付金额</p>
          <p className="mt-1 text-2xl font-bold text-amber-400">¥{pendingRevenue.toFixed(2)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs text-slate-500">环境信息</p>
          <p className="mt-1 font-mono text-sm text-slate-300">{ENV_ID}</p>
        </div>
      </div>

      {/* Recent orders */}
      <div>
        <h3 className="mb-3 text-sm font-semibold text-slate-300">最近订单</h3>
        <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-900">
              <tr>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">订单号</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">类型</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">项目</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">金额</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">状态</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">时间</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((o) => (
                <tr key={o._id} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{o.orderNo}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs">
                    {o.type === "counselor" ? "咨询" : o.type === "course" ? "课程" : o.type || "-"}
                  </td>
                  <td className="px-4 py-3 max-w-[200px] truncate text-slate-200">{o.itemTitle || "-"}</td>
                  <td className="px-4 py-3 text-slate-200">¥{(o.price || 0).toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${statusColor[o.status] || "bg-slate-500/10 text-slate-400"}`}>
                      {statusMap[o.status] || o.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">{o.createTime?.slice(0, 10)}</td>
                </tr>
              ))}
              {recentOrders.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">暂无订单数据</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
