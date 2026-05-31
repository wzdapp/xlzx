import { useState, useEffect, useCallback } from "react";
import { getDb } from "../../utils/cloudbase";
import { PageHeader, Modal, InputField, SelectField, EmptyState, LoadingSpinner, SearchInput, Pagination, ConfirmDialog } from "../../components/AdminUI";
import { useToast } from "../../components/ToastContext";

interface Agent {
  _id: string;
  name: string;
  phone: string;
  level: string;
  region: string;
  commissionRate: number;
  fee: number;
  _openid: string;
  status?: string;
}

const PAGE_SIZE = 12;

const emptyForm = { name: "", phone: "", level: "city_partner", region: "惠州", commissionRate: "30", fee: "50000" };

const levelMap: Record<string, string> = { city_partner: "城市合伙人", district_partner: "区域合伙人", national_partner: "全国合伙人" };
const levelOptions = [
  { value: "city_partner", label: "城市合伙人" },
  { value: "district_partner", label: "区域合伙人" },
  { value: "national_partner", label: "全国合伙人" },
];

export default function Agents() {
  const [data, setData] = useState<Agent[]>([]);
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
      const coll = db.collection("agents");
      const countRes = await coll.count();
      setTotal(countRes.total || 0);
      const res = await coll.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).get();
      setData((res.data || []) as Agent[]);
    } catch (e) {
      console.error(e);
      toast("加载代理失败", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(1); }, [load]);

  const reload = () => load(currentPage);

  const openAdd = () => { setEditingId(null); setForm(emptyForm); setModalOpen(true); };

  const openEdit = (a: Agent) => {
    setEditingId(a._id);
    setForm({
      name: a.name || "", phone: a.phone || "", level: a.level || "city_partner",
      region: a.region || "惠州", commissionRate: a.commissionRate ? String(a.commissionRate) : "30",
      fee: a.fee ? String(a.fee) : "50000",
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name) {
      toast("请填写姓名", "warning");
      return;
    }
    setSaving(true);
    try {
      const db = getDb();
      const payload: Record<string, unknown> = {
        name: form.name, phone: form.phone, level: form.level, region: form.region,
        commissionRate: parseInt(form.commissionRate) || 30,
        fee: parseInt(form.fee) || 50000,
      };
      if (editingId) {
        await db.collection("agents").doc(editingId).update(payload);
        toast("代理更新成功", "success");
      } else {
        await db.collection("agents").add({ ...payload, status: "active", createTime: new Date().toISOString() });
        toast("代理创建成功", "success");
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
      await db.collection("agents").doc(deleteTarget).remove();
      toast("代理已删除", "success");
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
      (a) =>
        a.name?.toLowerCase().includes(term) ||
        a.phone?.toLowerCase().includes(term) ||
        a.region?.toLowerCase().includes(term)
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
      <PageHeader title="代理管理" onAdd={openAdd} />

      <div className="mb-4 flex items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={handleSearch}
          placeholder="搜索姓名/手机/区域..."
        />
        <span className="text-xs text-slate-500">共 {displayTotal} 个</span>
      </div>

      {loading ? <LoadingSpinner /> : data.length === 0 ? <EmptyState message={searchTerm ? "未找到匹配代理" : "暂无代理数据"} /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900">
                <tr>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">姓名</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">手机</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">级别</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">区域</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">佣金比例</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">入驻费</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a._id} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                    <td className="px-4 py-3 text-slate-200">{a.name || "-"}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{a.phone || "-"}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-400">
                        {levelMap[a.level] || a.level}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{a.region}</td>
                    <td className="px-4 py-3 text-slate-200">{a.commissionRate || 30}%</td>
                    <td className="px-4 py-3 text-slate-200">¥{(a.fee || 0).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(a)} className="text-xs text-blue-400 hover:underline">编辑</button>
                        <button onClick={() => setDeleteTarget(a._id)} className="text-xs text-red-400 hover:underline">删除</button>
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
        title={editingId ? "编辑代理" : "新增代理"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">取消</button>
            <button onClick={handleSave} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50">{saving ? "保存中..." : "保存"}</button>
          </>
        }
      >
        <InputField label="姓名" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
        <InputField label="手机" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
        <div className="grid grid-cols-2 gap-4">
          <SelectField label="级别" value={form.level} onChange={(v) => setForm({ ...form, level: v })} options={levelOptions} />
          <InputField label="区域" value={form.region} onChange={(v) => setForm({ ...form, region: v })} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <InputField label="佣金比例(%)" value={form.commissionRate} onChange={(v) => setForm({ ...form, commissionRate: v })} type="number" />
          <InputField label="入驻费(元)" value={form.fee} onChange={(v) => setForm({ ...form, fee: v })} type="number" />
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除代理"
        message="确定要删除该代理吗？此操作不可恢复。"
        confirmLabel="删除"
        confirmDanger
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
