import { useState, useEffect, useCallback } from "react";
import { getDb } from "../../utils/cloudbase";
import { PageHeader, Modal, InputField, SelectField, TextareaField, EmptyState, LoadingSpinner, SearchInput, Pagination, ConfirmDialog } from "../../components/AdminUI";
import { useToast } from "../../components/ToastContext";

interface Feedback {
  _id: string;
  userId: string;
  type: string;
  content: string;
  contact: string;
  createTime: string;
  status: string;
}

interface FeedbackReply {
  feedbackId: string;
  content: string;
  createTime: string;
}

const PAGE_SIZE = 15;
const typeMap: Record<string, { label: string; className: string }> = {
  bug: { label: "功能问题", className: "bg-red-500/10 text-red-400" },
  suggestion: { label: "建议", className: "bg-blue-500/10 text-blue-400" },
  complaint: { label: "投诉", className: "bg-orange-500/10 text-orange-400" },
  other: { label: "其他", className: "bg-slate-500/10 text-slate-400" },
};

export default function Feedbacks() {
  const [data, setData] = useState<Feedback[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<Feedback | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [replying, setReplying] = useState(false);
  const [replies, setReplies] = useState<FeedbackReply[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async (page: number) => {
    setLoading(true);
    try {
      const db = getDb();
      let query = db.collection("feedbacks").orderBy("createTime", "desc");

      // Server-side status filter
      if (statusFilter === "pending") {
        // No direct "not equal" in CloudBase NoSQL, load all and filter below
      } else if (statusFilter === "resolved") {
        query = query.where({ status: "resolved" });
      }

      const countRes = await query.count();
      const cnt = countRes.total || 0;

      if (statusFilter === "pending") {
        // For pending, we approximate by fetching more and client-filtering
        setTotal(cnt); // This is approximate for pending case
      } else {
        setTotal(cnt);
      }

      const res = await query.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).get();
      let list = (res.data || []) as Feedback[];

      // Client-side pending filter
      if (statusFilter === "pending") {
        list = list.filter((f) => f.status !== "resolved");
      }

      setData(list);
    } catch (e) {
      console.error(e);
      toast("加载反馈失败", "error");
    } finally {
      setLoading(false);
    }
  }, [toast, statusFilter]);

  useEffect(() => { load(1); }, [load]);

  const reload = () => load(currentPage);

  const openDetail = async (f: Feedback) => {
    setDetailItem(f);
    setReplyContent("");
    setReplies([]);
    setDetailOpen(true);
    try {
      const db = getDb();
      const res = await db.collection("feedback_replies")
        .where({ feedbackId: f._id })
        .orderBy("createTime", "asc")
        .get();
      setReplies((res.data || []) as FeedbackReply[]);
    } catch {
      setReplies([]);
    }
  };

  const handleReply = async () => {
    if (!replyContent.trim() || !detailItem) {
      toast("请输入回复内容", "warning");
      return;
    }
    setReplying(true);
    try {
      const db = getDb();
      await db.collection("feedback_replies").add({
        feedbackId: detailItem._id,
        content: replyContent.trim(),
        createTime: new Date().toISOString(),
      });
      if (detailItem.status !== "resolved") {
        await db.collection("feedbacks").doc(detailItem._id).update({ status: "resolved" });
      }
      toast("回复成功", "success");
      setReplyContent("");
      reload();
      const updated = { ...detailItem, status: "resolved" };
      setDetailItem(updated);
      const repliesR = await db.collection("feedback_replies")
        .where({ feedbackId: detailItem._id })
        .orderBy("createTime", "asc")
        .get();
      setReplies((repliesR.data || []) as FeedbackReply[]);
    } catch (e) {
      console.error(e);
      toast("回复失败", "error");
    } finally {
      setReplying(false);
    }
  };

  const handleMarkResolved = async (id: string, currentStatus: string) => {
    if (currentStatus === "resolved") return;
    try {
      const db = getDb();
      await db.collection("feedbacks").doc(id).update({ status: "resolved" });
      toast("已标记为处理完成", "success");
      reload();
    } catch (e) {
      console.error(e);
      toast("操作失败", "error");
    }
  };

  const handleReopen = async (id: string) => {
    try {
      const db = getDb();
      await db.collection("feedbacks").doc(id).update({ status: "pending" });
      toast("已重新打开", "success");
      reload();
    } catch (e) {
      console.error(e);
      toast("操作失败", "error");
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const db = getDb();
      await db.collection("feedbacks").doc(deleteTarget).remove();
      toast("反馈已删除", "success");
      setDeleteTarget(null);
      reload();
    } catch (e) {
      console.error(e);
      toast("删除失败", "error");
    } finally {
      setDeleting(false);
    }
  };

  // Client-side text search
  let filtered = data;
  if (searchTerm.trim()) {
    const term = searchTerm.toLowerCase();
    filtered = filtered.filter(
      (f) =>
        f.content?.toLowerCase().includes(term) ||
        f.contact?.toLowerCase().includes(term) ||
        f.userId?.toLowerCase().includes(term)
    );
  }

  const displayTotal = searchTerm ? filtered.length : total;
  const totalPages = Math.ceil(displayTotal / PAGE_SIZE);
  const safePage = Math.min(currentPage, Math.max(1, totalPages || 1));

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    load(page);
  };

  const handleStatusFilter = (v: string) => {
    setStatusFilter(v);
    setCurrentPage(1);
  };

  const handleSearch = (v: string) => {
    setSearchTerm(v);
    if (currentPage !== 1) { setCurrentPage(1); load(1); }
  };

  return (
    <div>
      <PageHeader title="反馈管理" />

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex gap-1">
          {[
            { value: "all", label: "全部" },
            { value: "pending", label: "待处理" },
            { value: "resolved", label: "已处理" },
          ].map((f) => (
            <button
              key={f.value}
              onClick={() => handleStatusFilter(f.value)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                statusFilter === f.value
                  ? "bg-emerald-600 text-white"
                  : "border border-slate-700 text-slate-400 hover:text-slate-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <SearchInput
          value={searchTerm}
          onChange={handleSearch}
          placeholder="搜索反馈内容..."
        />
      </div>

      {loading ? <LoadingSpinner /> : data.length === 0 ? <EmptyState message={searchTerm ? "未找到匹配反馈" : "暂无反馈数据"} /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900">
                <tr>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">类型</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">内容</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">联系方式</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">状态</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">时间</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((f) => (
                  <tr key={f._id} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${typeMap[f.type]?.className || "bg-slate-500/10 text-slate-400"}`}>
                        {typeMap[f.type]?.label || f.type || "其他"}
                      </span>
                    </td>
                    <td
                      className="px-4 py-3 max-w-[300px] truncate text-slate-200 cursor-pointer hover:text-emerald-400"
                      onClick={() => openDetail(f)}
                    >
                      {f.content || "-"}
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{f.contact || (f.userId ? f.userId.slice(0, 12) + "..." : "-")}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${
                        f.status === "resolved" ? "bg-slate-500/10 text-slate-400" : "bg-amber-500/10 text-amber-400"
                      }`}>
                        {f.status === "resolved" ? "已处理" : "待处理"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{f.createTime?.slice(0, 10)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 flex-wrap">
                        <button onClick={() => openDetail(f)} className="text-xs text-emerald-400 hover:underline">详情</button>
                        {f.status !== "resolved" ? (
                          <button onClick={() => handleMarkResolved(f._id, f.status || "")} className="text-xs text-blue-400 hover:underline">标记已处理</button>
                        ) : (
                          <button onClick={() => handleReopen(f._id)} className="text-xs text-amber-400 hover:underline">重新打开</button>
                        )}
                        <button onClick={() => setDeleteTarget(f._id)} className="text-xs text-red-400 hover:underline">删除</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination current={safePage} total={displayTotal} pageSize={PAGE_SIZE} onChange={handlePageChange} />
        </>
      )}

      {/* Detail Modal */}
      <Modal
        open={detailOpen}
        title="反馈详情"
        onClose={() => setDetailOpen(false)}
        size="lg"
        footer={
          detailItem?.status !== "resolved" ? (
            <button onClick={handleReply} disabled={replying || !replyContent.trim()} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50">
              {replying ? "回复中..." : "发送回复"}
            </button>
          ) : null
        }
      >
        {detailItem && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-xs ${typeMap[detailItem.type]?.className || ""}`}>
                {typeMap[detailItem.type]?.label || detailItem.type}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${detailItem.status === "resolved" ? "bg-slate-500/10 text-slate-400" : "bg-amber-500/10 text-amber-400"}`}>
                {detailItem.status === "resolved" ? "已处理" : "待处理"}
              </span>
            </div>
            <div>
              <p className="text-xs text-slate-500">用户ID</p>
              <p className="text-sm text-slate-300 font-mono">{detailItem.userId || "-"}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">联系方式</p>
              <p className="text-sm text-slate-300">{detailItem.contact || "-"}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">反馈内容</p>
              <p className="mt-1 text-sm text-slate-100 whitespace-pre-wrap rounded-lg border border-slate-700 bg-slate-800 p-3">
                {detailItem.content}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">提交时间</p>
              <p className="text-sm text-slate-300">{detailItem.createTime}</p>
            </div>

            {/* Existing replies */}
            {replies.length > 0 && (
              <div>
                <p className="text-xs text-slate-500 mb-2">回复记录</p>
                <div className="space-y-2">
                  {replies.map((r, i) => (
                    <div key={i} className="rounded-lg border border-slate-700 bg-slate-800 p-3">
                      <p className="text-sm text-slate-200">{r.content}</p>
                      <p className="mt-1 text-xs text-slate-500">{r.createTime}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Reply form */}
            {detailItem.status !== "resolved" && (
              <div>
                <p className="text-xs text-slate-500 mb-2">发送回复</p>
                <TextareaField
                  label=""
                  value={replyContent}
                  onChange={setReplyContent}
                  placeholder="输入回复内容..."
                  required
                  textarea
                />
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除反馈"
        message="确定要删除该反馈吗？此操作不可恢复。"
        confirmLabel="删除"
        confirmDanger
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
