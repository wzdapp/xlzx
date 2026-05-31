import { useState, useEffect, useCallback } from "react";
import { getDb } from "../../utils/cloudbase";
import { PageHeader, Modal, InputField, SelectField, TextareaField, EmptyState, LoadingSpinner, SearchInput, Pagination, ConfirmDialog } from "../../components/AdminUI";
import { useToast } from "../../components/ToastContext";

interface Review {
  _id: string;
  orderId: string;
  counselorId: string;
  userId: string;
  rating: number;
  content: string;
  counselorName?: string;
  createTime: string;
}

const PAGE_SIZE = 15;

const emptyForm = { orderId: "", counselorId: "", counselorName: "", userId: "", rating: "5", content: "" };

export default function Reviews() {
  const [data, setData] = useState<Review[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async (page: number) => {
    setLoading(true);
    try {
      const db = getDb();
      const coll = db.collection("reviews").orderBy("createTime", "desc");
      const countRes = await coll.count();
      setTotal(countRes.total || 0);
      const res = await coll.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).get();
      setData((res.data || []) as Review[]);
    } catch (e) {
      console.error(e);
      toast("加载评价失败", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(1); }, [load]);

  const reload = () => load(currentPage);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (r: Review) => {
    setEditingId(r._id);
    setForm({
      orderId: r.orderId || "",
      counselorId: r.counselorId || "",
      counselorName: r.counselorName || "",
      userId: r.userId || "",
      rating: r.rating ? String(r.rating) : "5",
      content: r.content || "",
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.content) {
      toast("请填写评价内容", "warning");
      return;
    }
    setSaving(true);
    try {
      const db = getDb();
      const payload: Record<string, unknown> = {
        orderId: form.orderId,
        counselorId: form.counselorId,
        counselorName: form.counselorName,
        userId: form.userId,
        rating: Math.min(5, Math.max(1, parseInt(form.rating) || 5)),
        content: form.content,
      };
      if (!editingId) {
        payload.createTime = new Date().toISOString();
      }
      if (editingId) {
        await db.collection("reviews").doc(editingId).update(payload);
        toast("评价更新成功", "success");
      } else {
        await db.collection("reviews").add(payload);
        toast("评价创建成功", "success");
      }
      setModalOpen(false);
      reload();
    } catch (e) {
      console.error(e);
      toast("保存失败", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const db = getDb();
      await db.collection("reviews").doc(deleteTarget).remove();
      toast("评价已删除", "success");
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
      (r) =>
        r.content?.toLowerCase().includes(term) ||
        r.counselorName?.toLowerCase().includes(term) ||
        r.counselorId?.toLowerCase().includes(term) ||
        r.orderId?.toLowerCase().includes(term)
    );
  }

  const displayTotal = searchTerm ? filtered.length : total;
  const totalPages = Math.ceil(displayTotal / PAGE_SIZE);
  const safePage = Math.min(currentPage, Math.max(1, totalPages || 1));

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    load(page);
  };

  const handleSearch = (v: string) => {
    setSearchTerm(v);
    if (currentPage !== 1) { setCurrentPage(1); load(1); }
  };

  return (
    <div>
      <PageHeader title="评价管理" onAdd={openAdd} />

      <div className="mb-4 flex items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={handleSearch}
          placeholder="搜索评价内容/咨询师..."
        />
      </div>

      {loading ? <LoadingSpinner /> : data.length === 0 ? <EmptyState message={searchTerm ? "未找到匹配评价" : "暂无评价数据"} /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900">
                <tr>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">评分</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">内容</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">咨询师</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">用户ID</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">时间</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r._id} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                    <td className="px-4 py-3">
                      <span className="text-amber-400 whitespace-nowrap">
                        {"⭐".repeat(Math.min(5, r.rating || 0))}
                        <span className="text-slate-500 ml-1 text-xs">{r.rating || 0}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-[300px] truncate text-slate-200">{r.content || "-"}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">
                      {r.counselorName || (r.counselorId?.slice(0, 12) + "...") || "-"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">{r.userId?.slice(0, 12)}...</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{r.createTime?.slice(0, 10)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(r)} className="text-xs text-blue-400 hover:underline">编辑</button>
                        <button onClick={() => setDeleteTarget(r._id)} className="text-xs text-red-400 hover:underline">删除</button>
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

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        title={editingId ? "编辑评价" : "新增评价"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">取消</button>
            <button onClick={handleSave} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50">
              {saving ? "保存中..." : "保存"}
            </button>
          </>
        }
      >
        <SelectField label="评分" value={form.rating} onChange={(v) => setForm({ ...form, rating: v })} options={[
          { value: "5", label: "⭐⭐⭐⭐⭐ 5分" },
          { value: "4", label: "⭐⭐⭐⭐ 4分" },
          { value: "3", label: "⭐⭐⭐ 3分" },
          { value: "2", label: "⭐⭐ 2分" },
          { value: "1", label: "⭐ 1分" },
        ]} />
        <TextareaField label="评价内容" value={form.content} onChange={(v) => setForm({ ...form, content: v })} required textarea />
        <InputField label="订单ID" value={form.orderId} onChange={(v) => setForm({ ...form, orderId: v })} />
        <div className="grid grid-cols-2 gap-4">
          <InputField label="咨询师ID" value={form.counselorId} onChange={(v) => setForm({ ...form, counselorId: v })} />
          <InputField label="咨询师姓名" value={form.counselorName} onChange={(v) => setForm({ ...form, counselorName: v })} />
        </div>
        <InputField label="用户ID" value={form.userId} onChange={(v) => setForm({ ...form, userId: v })} />
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除评价"
        message="确定要删除该评价吗？此操作不可恢复。"
        confirmLabel="删除"
        confirmDanger
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
