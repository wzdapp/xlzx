import { useState, useEffect, useCallback } from "react";
import { getDb } from "../../utils/cloudbase";
import { PageHeader, Modal, InputField, SelectField, TextareaField, EmptyState, LoadingSpinner, SearchInput, Pagination, ConfirmDialog } from "../../components/AdminUI";
import { useToast } from "../../components/ToastContext";

interface Message {
  _id: string;
  userId: string;
  type: string;
  title: string;
  content: string;
  isRead: boolean;
  createTime: string;
}

const PAGE_SIZE = 15;

const emptyForm = { userId: "", type: "system", title: "", content: "" };

const typeMap: Record<string, string> = {
  system: "系统通知",
  appointment: "预约提醒",
  course: "课程通知",
  feedback: "反馈回复",
};
const typeOpts = Object.entries(typeMap).map(([v, l]) => ({ value: v, label: l }));

export default function Messages() {
  const [data, setData] = useState<Message[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [typeFilter, setTypeFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async (page: number) => {
    setLoading(true);
    try {
      const db = getDb();
      let query = db.collection("messages").orderBy("createTime", "desc");

      // Server-side type filter
      if (typeFilter !== "all") {
        query = query.where({ type: typeFilter });
      }

      const countRes = await query.count();
      setTotal(countRes.total || 0);

      const res = await query.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).get();
      setData((res.data || []) as Message[]);
    } catch (e) {
      console.error(e);
      toast("加载消息失败", "error");
    } finally {
      setLoading(false);
    }
  }, [toast, typeFilter]);

  useEffect(() => { load(1); }, [load]);

  const reload = () => load(currentPage);

  const openAdd = () => { setEditingId(null); setForm(emptyForm); setModalOpen(true); };

  const openEdit = (m: Message) => {
    setEditingId(m._id);
    setForm({ userId: m.userId || "", type: m.type || "system", title: m.title || "", content: m.content || "" });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.title || !form.content) {
      toast("请填写标题和内容", "warning");
      return;
    }
    setSaving(true);
    try {
      const db = getDb();
      const payload = {
        userId: form.userId,
        type: form.type,
        title: form.title,
        content: form.content,
        isRead: false,
        createTime: new Date().toISOString(),
      };
      if (editingId) {
        await db.collection("messages").doc(editingId).update(payload);
        toast("消息更新成功", "success");
      } else {
        await db.collection("messages").add(payload);
        toast("消息发送成功", "success");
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
      await db.collection("messages").doc(deleteTarget).remove();
      toast("消息已删除", "success");
      setDeleteTarget(null);
      reload();
    } catch (e) {
      console.error(e);
      toast("删除失败", "error");
    } finally {
      setDeleting(false);
    }
  };

  const toggleRead = async (m: Message) => {
    try {
      const db = getDb();
      await db.collection("messages").doc(m._id).update({ isRead: !m.isRead });
      reload();
      toast(m.isRead ? "已标记为未读" : "已标记为已读", "info");
    } catch (e) {
      console.error(e);
      toast("操作失败", "error");
    }
  };

  // Client-side text search
  let filtered = data;
  if (searchTerm.trim()) {
    const term = searchTerm.toLowerCase();
    filtered = filtered.filter(
      (m) =>
        m.title?.toLowerCase().includes(term) ||
        m.content?.toLowerCase().includes(term) ||
        m.userId?.toLowerCase().includes(term)
    );
  }

  const displayTotal = searchTerm ? filtered.length : total;
  const totalPages = Math.ceil(displayTotal / PAGE_SIZE);
  const safePage = Math.min(currentPage, Math.max(1, totalPages || 1));

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    load(page);
  };

  const handleTypeFilter = (v: string) => {
    setTypeFilter(v);
    setCurrentPage(1);
  };

  const handleSearch = (v: string) => {
    setSearchTerm(v);
    if (currentPage !== 1) { setCurrentPage(1); load(1); }
  };

  return (
    <div>
      <PageHeader title="消息管理" onAdd={openAdd} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 flex-wrap">
          {[{ value: "all", label: "全部" }, ...typeOpts].map((f) => (
            <button
              key={f.value}
              onClick={() => handleTypeFilter(f.value)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                typeFilter === f.value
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
          placeholder="搜索消息标题/内容..."
        />
        <span className="text-xs text-slate-500">共 {displayTotal} 条</span>
      </div>

      {loading ? <LoadingSpinner /> : data.length === 0 ? <EmptyState message={typeFilter !== "all" || searchTerm ? "未找到匹配消息" : "暂无消息数据"} /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900">
                <tr>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">类型</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">标题</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">用户ID</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">已读</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">时间</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m._id} className={`border-b border-slate-800/50 hover:bg-slate-900/50 ${!m.isRead ? "bg-slate-900/30" : ""}`}>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-xs text-slate-300">
                        {typeMap[m.type] || m.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-[200px] truncate text-slate-200">{m.title}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">{m.userId?.slice(0, 12)}...</td>
                    <td className="px-4 py-3">
                      <button onClick={() => toggleRead(m)} className="text-xs cursor-pointer">
                        <span className={`${m.isRead ? "text-slate-500" : "text-emerald-400 font-medium"}`}>
                          {m.isRead ? "已读" : "未读"}
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{m.createTime?.slice(0, 10)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(m)} className="text-xs text-blue-400 hover:underline">编辑</button>
                        <button onClick={() => setDeleteTarget(m._id)} className="text-xs text-red-400 hover:underline">删除</button>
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

      <Modal
        open={modalOpen}
        title={editingId ? "编辑消息" : "发送新消息"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">取消</button>
            <button onClick={handleSave} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50">
              {saving ? "保存中..." : editingId ? "更新" : "发送"}
            </button>
          </>
        }
      >
        <SelectField label="消息类型" value={form.type} onChange={(v) => setForm({ ...form, type: v })} options={typeOpts} />
        <InputField label="标题" value={form.title} onChange={(v) => setForm({ ...form, title: v })} required />
        <InputField label="用户ID (留空发送给所有人)" value={form.userId} onChange={(v) => setForm({ ...form, userId: v })} />
        <TextareaField label="内容" value={form.content} onChange={(v) => setForm({ ...form, content: v })} required textarea />
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除消息"
        message="确定要删除该消息吗？此操作不可恢复。"
        confirmLabel="删除"
        confirmDanger
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
