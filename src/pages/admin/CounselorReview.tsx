import { useState, useEffect, useCallback } from "react";
import { getDb } from "../../utils/cloudbase";
import { PageHeader, LoadingSpinner, EmptyState, SearchInput } from "../../components/AdminUI";
import { CloudImage } from "../../components/CloudImage";
import { useToast } from "../../components/ToastContext";

interface Counselor {
  _id: string;
  name: string;
  title: string;
  city: string;
  price: number;
  rating: string;
  status: string;
  description: string;
  serviceTypes: string[];
  avatar: string;
  phone?: string;
  email?: string;
  createTime: string;
  _openid?: string;
  reviewTime?: string;
  reviewNote?: string;
}

const STATUS_TABS = [
  { key: "pending", label: "待审核", color: "bg-amber-500/10 text-amber-400" },
  { key: "approved", label: "已通过", color: "bg-emerald-500/10 text-emerald-400" },
  { key: "rejected", label: "已拒绝", color: "bg-red-500/10 text-red-400" },
];

export default function CounselorReview() {
  const [data, setData] = useState<Counselor[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("pending");
  const [searchTerm, setSearchTerm] = useState("");
  const [detailTarget, setDetailTarget] = useState<Counselor | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [approving, setApproving] = useState(false);
  const [rejectConfirm, setRejectConfirm] = useState<Counselor | null>(null);
  const { toast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const db = getDb();
      const coll = db.collection("counselors");
      const res = await coll
        .where({ status: activeTab })
        .orderBy("createTime", "desc")
        .limit(100)
        .get();
      setData((res.data || []) as Counselor[]);
    } catch (e) {
      console.error(e);
      toast("加载失败", "error");
    } finally {
      setLoading(false);
    }
  }, [activeTab, toast]);

  useEffect(() => { load(); }, [load]);

  const handleApprove = async (counselor: Counselor) => {
    setApproving(true);
    try {
      const db = getDb();
      await db.collection("counselors").doc(counselor._id).update({
        status: "approved",
        reviewTime: new Date().toISOString(),
        reviewNote: reviewNote || "审核通过",
      });

      // 发送审核通过消息
      try {
        await db.collection("messages").add({
          _openid: counselor._openid || "",
          type: "system",
          title: "入驻审核通过",
          content: `恭喜！您的咨询师入驻申请已通过审核。现在您可以开始接收咨询预约了。`,
          read: false,
          createTime: new Date(),
        });
      } catch (msgErr) {
        console.error("发送审核通过消息失败:", msgErr);
      }

      toast("已通过审核", "success");
      setDetailTarget(null);
      setReviewNote("");
      load();
    } catch (e) {
      console.error(e);
      toast("操作失败", "error");
    } finally {
      setApproving(false);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectConfirm) return;
    if (!reviewNote.trim()) {
      toast("请填写拒绝原因", "warning");
      return;
    }
    setApproving(true);
    try {
      const db = getDb();
      await db.collection("counselors").doc(rejectConfirm._id).update({
        status: "rejected",
        reviewTime: new Date().toISOString(),
        reviewNote: reviewNote,
      });

      // 发送拒绝消息
      try {
        await db.collection("messages").add({
          _openid: rejectConfirm._openid || "",
          type: "system",
          title: "入驻审核未通过",
          content: `很遗憾，您的咨询师入驻申请未通过审核。原因：${reviewNote}。您可以在完善资料后重新提交申请。`,
          read: false,
          createTime: new Date(),
        });
      } catch (msgErr) {
        console.error("发送审核拒绝消息失败:", msgErr);
      }

      toast("已拒绝申请", "success");
      setRejectConfirm(null);
      setDetailTarget(null);
      setReviewNote("");
      load();
    } catch (e) {
      console.error(e);
      toast("操作失败", "error");
    } finally {
      setApproving(false);
    }
  };

  let filtered = data;
  if (searchTerm.trim()) {
    const term = searchTerm.toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.name?.toLowerCase().includes(term) ||
        c.title?.toLowerCase().includes(term) ||
        c.city?.toLowerCase().includes(term)
    );
  }

  const activeTabInfo = STATUS_TABS.find((t) => t.key === activeTab);

  return (
    <div>
      <PageHeader title="咨询师审核" />
      <p className="text-xs text-slate-400 -mt-2 mb-4">审核咨询师入驻申请，处理待审核、已通过、已拒绝的记录</p>

      {/* Tab 切换 */}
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

      {/* 搜索 */}
      <div className="mb-4">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder="搜索姓名/职称/城市..."
        />
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : filtered.length === 0 ? (
        <EmptyState message={
          searchTerm ? "未找到匹配咨询师" :
          activeTab === "pending" ? "暂无待审核咨询师" :
          activeTab === "approved" ? "暂无已通过咨询师" :
          "暂无已拒绝咨询师"
        } />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-900">
              <tr>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">头像</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">姓名</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">职称</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">城市</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">价格</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">申请时间</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">状态</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-400">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c._id} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                  <td className="px-4 py-3">
                    {c.avatar ? (
                      <CloudImage src={c.avatar} alt="" className="h-8 w-8 rounded-full object-cover border border-slate-700" />
                    ) : (
                      <div className="h-8 w-8 rounded-full bg-slate-700 flex items-center justify-center text-xs text-slate-400">
                        {c.name?.charAt(0) || "?"}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-200">{c.name}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{c.title}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{c.city || "-"}</td>
                  <td className="px-4 py-3 text-slate-200">¥{(c.price || 0).toFixed(2)}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs">
                    {c.createTime ? new Date(c.createTime).toLocaleDateString("zh-CN") : "-"}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${activeTabInfo?.color || ""}`}>
                      {activeTabInfo?.label || c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => { setDetailTarget(c); setReviewNote(""); }}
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
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto custom-scrollbar" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-slate-800">
              <h3 className="text-base font-semibold text-slate-200">咨询师详情</h3>
              <button onClick={() => setDetailTarget(null)} className="text-slate-500 hover:text-slate-300">✕</button>
            </div>
            <div className="p-5 space-y-4">
              {/* 基本信息 */}
              <div className="flex items-center gap-4">
                {detailTarget.avatar ? (
                  <CloudImage src={detailTarget.avatar} alt="" className="h-16 w-16 rounded-full object-cover border-2 border-slate-700" />
                ) : (
                  <div className="h-16 w-16 rounded-full bg-slate-700 flex items-center justify-center text-2xl text-slate-400">
                    {detailTarget.name?.charAt(0) || "?"}
                  </div>
                )}
                <div>
                  <div className="text-lg font-semibold text-slate-200">{detailTarget.name}</div>
                  <div className="text-sm text-slate-400">{detailTarget.title}</div>
                  <div className="text-xs text-slate-500 mt-1">{detailTarget.city || "未知城市"} · ¥{(detailTarget.price || 0).toFixed(2)}/次</div>
                </div>
              </div>

              {/* 联系方式 */}
              <div className="bg-slate-800/50 rounded-lg p-3 space-y-2">
                <div className="text-xs text-slate-400">联系方式</div>
                <div className="flex gap-6 text-sm text-slate-300">
                  <span>📱 {detailTarget.phone || "未填写"}</span>
                  <span>📧 {detailTarget.email || "未填写"}</span>
                </div>
              </div>

              {/* 服务类型 */}
              <div>
                <div className="text-xs text-slate-400 mb-2">服务方式</div>
                <div className="flex flex-wrap gap-2">
                  {(detailTarget.serviceTypes || []).map((s, i) => (
                    <span key={i} className="px-2 py-1 rounded-full text-xs bg-slate-800 text-slate-300">{s}</span>
                  ))}
                  {(!detailTarget.serviceTypes || detailTarget.serviceTypes.length === 0) && (
                    <span className="text-xs text-slate-500">未设置</span>
                  )}
                </div>
              </div>

              {/* 简介 */}
              <div>
                <div className="text-xs text-slate-400 mb-2">个人简介</div>
                <p className="text-sm text-slate-300 leading-relaxed bg-slate-800/50 rounded-lg p-3">
                  {detailTarget.description || "暂无简介"}
                </p>
              </div>

              {/* 审核备注 */}
              {activeTab === "pending" && (
                <div>
                  <label className="text-xs text-slate-400 mb-2 block">审核备注</label>
                  <textarea
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="可选填写审核备注..."
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none resize-none"
                    rows={3}
                  />
                </div>
              )}

              {/* 已审核记录 */}
              {activeTab !== "pending" && detailTarget.reviewNote && (
                <div>
                  <div className="text-xs text-slate-400 mb-2">审核备注</div>
                  <p className="text-sm text-slate-400 bg-slate-800/50 rounded-lg p-3">{detailTarget.reviewNote}</p>
                </div>
              )}

              {/* 操作按钮 - 仅待审核 */}
              {activeTab === "pending" && (
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => handleApprove(detailTarget)}
                    disabled={approving}
                    className="flex-1 rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {approving ? "处理中..." : "✓ 通过审核"}
                  </button>
                  <button
                    onClick={() => { setRejectConfirm(detailTarget); }}
                    disabled={approving}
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

      {/* 拒绝确认弹窗 */}
      <div className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 ${rejectConfirm ? "" : "hidden"}`}>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm mx-4 p-5">
          <h3 className="text-base font-semibold text-slate-200 mb-3">拒绝入驻申请</h3>
          <p className="text-sm text-slate-400 mb-4">
            确定拒绝「{rejectConfirm?.name || "该咨询师"}」的入驻申请吗？请填写拒绝原因。
          </p>
          <textarea
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="请填写拒绝原因（必填）"
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-red-500 focus:outline-none resize-none mb-4"
            rows={3}
          />
          <div className="flex gap-3">
            <button onClick={() => { setRejectConfirm(null); setReviewNote(""); }} className="flex-1 rounded-lg border border-slate-700 py-2 text-sm text-slate-400 hover:bg-slate-800">
              取消
            </button>
            <button
              onClick={handleRejectConfirm}
              disabled={approving || !reviewNote.trim()}
              className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
            >
              {approving ? "处理中..." : "确认拒绝"}
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
