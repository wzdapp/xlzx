import { useState, useEffect, useCallback } from "react";
import { getDb } from "../../utils/cloudbase";
import { PageHeader, LoadingSpinner, EmptyState, SearchInput } from "../../components/AdminUI";
import { useToast } from "../../components/ToastContext";

interface Settlement {
  _id: string;
  counselorId?: string;
  agentId?: string;
  amount: number;
  status: string;
  type: string;
  bankInfo?: { bank: string; cardNo: string; holder?: string };
  note?: string;
  reviewNote?: string;
  createTime: string;
  _openid?: string;
}

const STATUS_TABS = [
  { key: "pending", label: "待处理", color: "bg-amber-500/10 text-amber-400" },
  { key: "completed", label: "已到账", color: "bg-emerald-500/10 text-emerald-400" },
  { key: "rejected", label: "已拒绝", color: "bg-red-500/10 text-red-400" },
];

export default function Settlements() {
  const [data, setData] = useState<Settlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("pending");
  const [searchTerm, setSearchTerm] = useState("");
  const [detailTarget, setDetailTarget] = useState<Settlement | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [processing, setProcessing] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const db = getDb();
      const coll = db.collection("settlements");
      const res = await coll
        .where({ status: activeTab })
        .orderBy("createTime", "desc")
        .limit(100)
        .get();
      setData((res.data || []) as Settlement[]);
    } catch (e) {
      console.error(e);
      toast("加载失败", "error");
    } finally {
      setLoading(false);
    }
  }, [activeTab, toast]);

  useEffect(() => { load(); }, [load]);

  const handleComplete = async (item: Settlement) => {
    setProcessing(true);
    try {
      const db = getDb();
      await db.collection("settlements").doc(item._id).update({
        status: "completed",
        note: reviewNote || "已打款到账",
        reviewTime: new Date().toISOString(),
      });
      toast("已标记为到账", "success");
      setDetailTarget(null);
      setReviewNote("");
      load();
    } catch (e) {
      console.error(e);
      toast("操作失败", "error");
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (item: Settlement) => {
    if (!reviewNote.trim()) {
      toast("请填写拒绝原因", "warning");
      return;
    }
    setProcessing(true);
    try {
      const db = getDb();
      await db.collection("settlements").doc(item._id).update({
        status: "rejected",
        reviewNote: reviewNote,
        reviewTime: new Date().toISOString(),
      });
      toast("已拒绝", "success");
      setDetailTarget(null);
      setReviewNote("");
      load();
    } catch (e) {
      console.error(e);
      toast("操作失败", "error");
    } finally {
      setProcessing(false);
    }
  };

  let filtered = data;
  if (searchTerm.trim()) {
    const term = searchTerm.toLowerCase();
    filtered = filtered.filter((s) => {
      const bank = s.bankInfo?.bank?.toLowerCase() || "";
      const holder = s.bankInfo?.holder?.toLowerCase() || "";
      const cardNo = s.bankInfo?.cardNo || "";
      return bank.includes(term) || holder.includes(term) || cardNo.includes(term);
    });
  }

  const totalPending = data
    .filter((s) => s.status === "pending")
    .reduce((sum, s) => sum + (s.amount || 0), 0);

  return (
    <div>
      <PageHeader title="结算管理" />
      <p className="text-xs text-slate-400 -mt-2 mb-4">
        管理咨询师和代理的提现申请，待处理总额：<span className="text-amber-400 font-medium">¥{totalPending.toFixed(2)}</span>
      </p>

      {/* Tab */}
      <div className="flex gap-1 mb-4 bg-slate-900 rounded-lg p-1 w-fit">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => { setActiveTab(tab.key); setSearchTerm(""); }}
            className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors ${
              activeTab === tab.key
                ? "bg-slate-800 text-slate-200"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mb-4">
        <SearchInput value={searchTerm} onChange={setSearchTerm} placeholder="搜索银行/持卡人..." />
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : filtered.length === 0 ? (
        <EmptyState message={activeTab === "pending" ? "暂无待处理提现" : activeTab === "completed" ? "暂无已到账记录" : "暂无已拒绝记录"} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-900">
              <tr>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">金额</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">类型</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">银行</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">卡号</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">持卡人</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">申请时间</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">状态</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s._id} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                  <td className="px-4 py-3 text-slate-200 font-medium">¥{(s.amount || 0).toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs rounded-full px-2 py-0.5 ${
                      s.type === "agent_withdraw" ? "bg-violet-500/10 text-violet-400" : "bg-blue-500/10 text-blue-400"
                    }`}>
                      {s.type === "agent_withdraw" ? "代理提现" : "咨询师提现"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{s.bankInfo?.bank || "-"}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{s.bankInfo?.cardNo || "-"}</td>
                  <td className="px-4 py-3 text-slate-300 text-xs">{s.bankInfo?.holder || "-"}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs">
                    {s.createTime ? new Date(s.createTime).toLocaleDateString("zh-CN") : "-"}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${
                      STATUS_TABS.find((t) => t.key === s.status)?.color || "bg-slate-500/10 text-slate-400"
                    }`}>
                      {STATUS_TABS.find((t) => t.key === s.status)?.label || s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => { setDetailTarget(s); setReviewNote(""); }}
                      className="text-xs text-blue-400 hover:underline"
                    >
                      查看详情
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 详情弹窗 */}
      {detailTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setDetailTarget(null)}>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-slate-800">
              <h3 className="text-base font-semibold text-slate-200">提现详情</h3>
              <button onClick={() => setDetailTarget(null)} className="text-slate-500 hover:text-slate-300">✕</button>
            </div>
            <div className="p-5 space-y-4">
              <div className="bg-slate-800/50 rounded-lg p-4">
                <div className="text-3xl font-bold text-slate-100">¥{(detailTarget.amount || 0).toFixed(2)}</div>
                <div className="text-xs text-slate-400 mt-1">
                  {detailTarget.type === "agent_withdraw" ? "代理佣金提现" : "咨询师收入提现"}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">银行</span>
                  <span className="text-slate-200">{detailTarget.bankInfo?.bank || "-"}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">卡号</span>
                  <span className="text-slate-200">{detailTarget.bankInfo?.cardNo || "-"}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">持卡人</span>
                  <span className="text-slate-200">{detailTarget.bankInfo?.holder || "-"}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">申请时间</span>
                  <span className="text-slate-200">{detailTarget.createTime ? new Date(detailTarget.createTime).toLocaleString("zh-CN") : "-"}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">状态</span>
                  <span className={STATUS_TABS.find((t) => t.key === detailTarget.status)?.color || "text-slate-400"}>
                    {STATUS_TABS.find((t) => t.key === detailTarget.status)?.label || detailTarget.status}
                  </span>
                </div>
              </div>

              {detailTarget.status === "pending" && (
                <div>
                  <label className="text-xs text-slate-400 mb-2 block">处理备注</label>
                  <textarea
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="可选填写处理备注..."
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none resize-none"
                    rows={2}
                  />
                </div>
              )}

              {(detailTarget.status === "completed" || detailTarget.status === "rejected") && detailTarget.note && (
                <div>
                  <div className="text-xs text-slate-400 mb-1">处理备注</div>
                  <p className="text-sm text-slate-400 bg-slate-800/50 rounded-lg p-3">{detailTarget.note}</p>
                </div>
              )}

              {detailTarget.status === "pending" && (
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => handleComplete(detailTarget)}
                    disabled={processing}
                    className="flex-1 rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {processing ? "处理中..." : "✓ 标记到账"}
                  </button>
                  <button
                    onClick={() => handleReject(detailTarget)}
                    disabled={processing}
                    className="rounded-lg border border-red-500/30 bg-red-500/10 px-6 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/20 disabled:opacity-50"
                  >
                    ✕ 拒绝
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
