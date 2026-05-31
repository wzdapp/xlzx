import { useState, useEffect, useCallback } from "react";
import { getDb } from "../../utils/cloudbase";
import { PageHeader, Modal, InputField, TextareaField, SelectField, UploadField, EmptyState, LoadingSpinner, SearchInput, Pagination, ConfirmDialog } from "../../components/AdminUI";
import { CloudImage } from "../../components/CloudImage";
import { useToast } from "../../components/ToastContext";

interface Counselor {
  _id: string;
  name: string;
  title: string;
  city: string;
  price: number;
  rating: number;
  reviewCount: number;
  status: string;
  description: string;
  serviceTypes: string[];
  avatar: string;
  phone?: string;
  email?: string;
}

const PAGE_SIZE = 12;

const emptyForm = { name: "", title: "", city: "", price: "", rating: "5", status: "active", description: "", serviceTypes: "", avatar: "", phone: "", email: "" };

export default function Counselors() {
  const [data, setData] = useState<Counselor[]>([]);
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
      const coll = db.collection("counselors");

      // Get total count
      const countRes = await coll.count();
      const cnt = countRes.total || 0;
      setTotal(cnt);

      // Get paged data
      const res = await coll
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .get();
      setData((res.data || []) as Counselor[]);
    } catch (e) {
      console.error(e);
      toast("加载咨询师失败", "error");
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

  const openEdit = (c: Counselor) => {
    setEditingId(c._id);
    setForm({
      name: c.name || "", title: c.title || "", city: c.city || "",
      price: c.price ? String(c.price) : "", rating: c.rating ? String(c.rating) : "5",
      status: c.status || "active", description: c.description || "",
      serviceTypes: (c.serviceTypes || []).join("、"), avatar: c.avatar || "",
      phone: c.phone || "", email: c.email || "",
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.title) {
      toast("请填写姓名和职称", "warning");
      return;
    }
    setSaving(true);
    try {
      const db = getDb();
      const payload: Record<string, unknown> = {
        name: form.name,
        title: form.title,
        city: form.city,
        phone: form.phone,
        email: form.email,
        price: parseFloat(form.price) || 0,
        rating: editingId ? parseFloat(form.rating) || 5 : 5,
        status: form.status,
        description: form.description,
        serviceTypes: form.serviceTypes.split(/[,，、]/).map((s: string) => s.trim()).filter(Boolean),
        avatar: form.avatar,
      };
      if (!editingId) {
        payload.reviewCount = 0;
        payload.createTime = new Date().toISOString();
      }

      if (editingId) {
        await db.collection("counselors").doc(editingId).update(payload);
        toast("咨询师更新成功", "success");
      } else {
        await db.collection("counselors").add(payload);
        toast("咨询师创建成功", "success");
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
      await db.collection("counselors").doc(deleteTarget).remove();
      toast("咨询师已删除", "success");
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
      (c) =>
        c.name?.toLowerCase().includes(term) ||
        c.title?.toLowerCase().includes(term) ||
        c.city?.toLowerCase().includes(term)
    );
  }

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    load(page);
  };

  const handleSearch = (v: string) => {
    setSearchTerm(v);
    if (currentPage !== 1) {
      setCurrentPage(1);
      load(1);
    }
  };

  const displayTotal = searchTerm ? filtered.length : total;
  const totalPages = Math.ceil(displayTotal / PAGE_SIZE);
  const safePage = Math.min(currentPage, Math.max(1, totalPages || 1));

  return (
    <div>
      <PageHeader title="咨询师管理" onAdd={openAdd} />

      <div className="mb-4 flex items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={handleSearch}
          placeholder="搜索姓名/职称/城市..."
        />
        <span className="text-xs text-slate-500">共 {displayTotal} 位</span>
      </div>

      {loading ? <LoadingSpinner /> : data.length === 0 ? <EmptyState message={searchTerm ? "未找到匹配咨询师" : "暂无咨询师数据"} /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900">
                <tr>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">头像</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">姓名</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">职称</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">城市</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">价格</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">评分</th>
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
                    <td className="px-4 py-3 text-slate-200">⭐{c.rating || "5"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${c.status === "active" ? "bg-emerald-500/10 text-emerald-400" : "bg-slate-500/10 text-slate-400"}`}>
                        {c.status === "active" ? "启用" : "禁用"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(c)} className="text-xs text-blue-400 hover:underline">编辑</button>
                        <button onClick={() => setDeleteTarget(c._id)} className="text-xs text-red-400 hover:underline">删除</button>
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

      {/* Modal */}
      <Modal
        open={modalOpen}
        title={editingId ? "编辑咨询师" : "新增咨询师"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">取消</button>
            <button onClick={handleSave} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50">{saving ? "保存中..." : "保存"}</button>
          </>
        }
      >
        <UploadField label="头像" value={form.avatar} onChange={(v) => setForm({ ...form, avatar: v })} cloudPath="counselors" />
        <InputField label="姓名" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
        <InputField label="职称" value={form.title} onChange={(v) => setForm({ ...form, title: v })} required />
        <div className="grid grid-cols-2 gap-4">
          <InputField label="城市" value={form.city} onChange={(v) => setForm({ ...form, city: v })} />
          <InputField label="价格(元)" value={form.price} onChange={(v) => setForm({ ...form, price: v })} type="number" />
        </div>
        {editingId && (
          <InputField label="评分(1-5)" value={form.rating} onChange={(v) => setForm({ ...form, rating: v })} type="number" />
        )}
        <SelectField label="状态" value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={[{ value: "active", label: "启用" }, { value: "inactive", label: "禁用" }]} />
        <div className="grid grid-cols-2 gap-4">
          <InputField label="手机" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
          <InputField label="邮箱" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
        </div>
        <InputField label="服务方式(逗号分隔)" value={form.serviceTypes} onChange={(v) => setForm({ ...form, serviceTypes: v })} placeholder="文字咨询、视频咨询、面对面咨询" />
        <TextareaField label="简介" value={form.description} onChange={(v) => setForm({ ...form, description: v })} textarea />
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除咨询师"
        message="确定要删除该咨询师吗？此操作不可恢复。"
        confirmLabel="删除"
        confirmDanger
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
