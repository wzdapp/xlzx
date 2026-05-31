import { useState, useEffect, useCallback } from "react";
import { getDb } from "../../utils/cloudbase";
import { PageHeader, Modal, InputField, SelectField, EmptyState, LoadingSpinner, SearchInput, Pagination, ConfirmDialog } from "../../components/AdminUI";
import { useToast } from "../../components/ToastContext";

interface Venue {
  _id: string;
  name: string;
  address: string;
  type: string;
  city?: string;
  capacity?: number;
}

const PAGE_SIZE = 12;

const emptyForm = { name: "", address: "", type: "offline", city: "", capacity: "" };

export default function Venues() {
  const [data, setData] = useState<Venue[]>([]);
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
      const coll = db.collection("venues");
      const countRes = await coll.count();
      setTotal(countRes.total || 0);
      const res = await coll.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).get();
      setData((res.data || []) as Venue[]);
    } catch (e) {
      console.error(e);
      toast("加载场地失败", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(1); }, [load]);

  const reload = () => load(currentPage);

  const openAdd = () => { setEditingId(null); setForm(emptyForm); setModalOpen(true); };

  const openEdit = (v: Venue) => {
    setEditingId(v._id);
    setForm({
      name: v.name || "", address: v.address || "", type: v.type || "offline",
      city: v.city || "", capacity: v.capacity ? String(v.capacity) : "",
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name) {
      toast("请填写场地名称", "warning");
      return;
    }
    setSaving(true);
    try {
      const db = getDb();
      const payload: Record<string, unknown> = {
        name: form.name, address: form.address, type: form.type,
        city: form.city, capacity: parseInt(form.capacity) || 0,
      };
      if (editingId) {
        await db.collection("venues").doc(editingId).update(payload);
        toast("场地更新成功", "success");
      } else {
        await db.collection("venues").add(payload);
        toast("场地创建成功", "success");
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
      await db.collection("venues").doc(deleteTarget).remove();
      toast("场地已删除", "success");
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
      (v) =>
        v.name?.toLowerCase().includes(term) ||
        v.address?.toLowerCase().includes(term) ||
        v.city?.toLowerCase().includes(term)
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
      <PageHeader title="场地管理" onAdd={openAdd} />

      <div className="mb-4 flex items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={handleSearch}
          placeholder="搜索场地名称/地址..."
        />
        <span className="text-xs text-slate-500">共 {displayTotal} 个</span>
      </div>

      {loading ? <LoadingSpinner /> : data.length === 0 ? <EmptyState message={searchTerm ? "未找到匹配场地" : "暂无场地数据"} /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900">
                <tr>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">名称</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">城市</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">地址</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">类型</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">容量</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((v) => (
                  <tr key={v._id} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                    <td className="px-4 py-3 text-slate-200">{v.name}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{v.city || "-"}</td>
                    <td className="px-4 py-3 max-w-[200px] truncate text-slate-400 text-xs">{v.address || "-"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${v.type === "online" ? "bg-blue-500/10 text-blue-400" : "bg-slate-500/10 text-slate-300"}`}>
                        {v.type === "online" ? "线上" : "线下"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{v.capacity || "-"}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(v)} className="text-xs text-blue-400 hover:underline">编辑</button>
                        <button onClick={() => setDeleteTarget(v._id)} className="text-xs text-red-400 hover:underline">删除</button>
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
        title={editingId ? "编辑场地" : "新增场地"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">取消</button>
            <button onClick={handleSave} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50">{saving ? "保存中..." : "保存"}</button>
          </>
        }
      >
        <InputField label="名称" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
        <div className="grid grid-cols-2 gap-4">
          <SelectField label="类型" value={form.type} onChange={(v) => setForm({ ...form, type: v })} options={[
            { value: "online", label: "线上" }, { value: "offline", label: "线下" },
          ]} />
          <InputField label="城市" value={form.city} onChange={(v) => setForm({ ...form, city: v })} />
        </div>
        <InputField label="地址" value={form.address} onChange={(v) => setForm({ ...form, address: v })} />
        <InputField label="容量(人)" value={form.capacity} onChange={(v) => setForm({ ...form, capacity: v })} type="number" />
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除场地"
        message="确定要删除该场地吗？此操作不可恢复。"
        confirmLabel="删除"
        confirmDanger
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
