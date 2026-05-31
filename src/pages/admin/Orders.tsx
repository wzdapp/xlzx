import { useState, useEffect, useCallback } from "react";
import { getDb } from "../../utils/cloudbase";
import { PageHeader, Modal, InputField, SelectField, EmptyState, LoadingSpinner, SearchInput, Pagination, ConfirmDialog, StatusBadge } from "../../components/AdminUI";
import { useToast } from "../../components/ToastContext";

interface Order {
  _id: string;
  orderNo: string;
  type: string;
  itemId: string;
  itemTitle: string;
  price: number;
  status: string;
  userId: string;
  counselorId: string;
  date: string;
  timeSlot: string;
  venue: string;
  createTime: string;
}

const PAGE_SIZE = 15;

const emptyForm = { orderNo: "", type: "counselor", itemTitle: "", price: "", status: "pending", date: "", timeSlot: "", venue: "" };

const statusMap: Record<string, { label: string; className: string }> = {
  all: { label: "全部", className: "" },
  pending: { label: "待支付", className: "bg-yellow-500/10 text-yellow-400" },
  paid: { label: "已支付", className: "bg-blue-500/10 text-blue-400" },
  confirmed: { label: "已确认", className: "bg-emerald-500/10 text-emerald-400" },
  completed: { label: "已完成", className: "bg-slate-500/10 text-slate-400" },
  cancelled: { label: "已取消", className: "bg-red-500/10 text-red-400" },
  refunded: { label: "已退款", className: "bg-orange-500/10 text-orange-400" },
};

export default function Orders() {
  const [data, setData] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async (page: number) => {
    setLoading(true);
    try {
      const db = getDb();
      let query = db.collection("orders").orderBy("createTime", "desc");

      // Server-side status filter
      if (statusFilter !== "all") {
        query = query.where({ status: statusFilter });
      }

      const countRes = await query.count();
      setTotal(countRes.total || 0);

      const res = await query.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).get();
      setData((res.data || []) as Order[]);
    } catch (e) {
      console.error(e);
      toast("加载订单失败", "error");
    } finally {
      setLoading(false);
    }
  }, [toast, statusFilter]);

  useEffect(() => { load(1); }, [load]);

  const reload = () => load(currentPage);

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...emptyForm, orderNo: "NO" + Date.now() });
    setModalOpen(true);
  };

  const openEdit = (o: Order) => {
    setEditingId(o._id);
    setForm({
      orderNo: o.orderNo || "", type: o.type || "counselor", itemTitle: o.itemTitle || "",
      price: o.price ? String(o.price) : "", status: o.status || "pending",
      date: o.date || "", timeSlot: o.timeSlot || "", venue: o.venue || "",
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.orderNo || !form.itemTitle) {
      toast("请填写订单号和项目名称", "warning");
      return;
    }
    setSaving(true);
    try {
      const db = getDb();
      const payload: Record<string, unknown> = {
        orderNo: form.orderNo,
        type: form.type,
        itemTitle: form.itemTitle,
        price: parseFloat(form.price) || 0,
        status: form.status,
        date: form.date,
        timeSlot: form.timeSlot,
        venue: form.venue,
      };
      if (!editingId) {
        payload.createTime = new Date().toISOString();
      }
      if (editingId) {
        await db.collection("orders").doc(editingId).update(payload);
        toast("订单更新成功", "success");
      } else {
        await db.collection("orders").add(payload);
        toast("订单创建成功", "success");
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
      await db.collection("orders").doc(deleteTarget).remove();
      toast("订单已删除", "success");
      setDeleteTarget(null);
      reload();
    } catch (e) {
      console.error(e);
      toast("删除失败", "error");
    } finally {
      setDeleting(false);
    }
  };

  // Client-side text search on loaded page data
  let filtered = data;
  if (searchTerm.trim()) {
    const term = searchTerm.toLowerCase();
    filtered = filtered.filter(
      (o) =>
        o.orderNo?.toLowerCase().includes(term) ||
        o.itemTitle?.toLowerCase().includes(term)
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
      <PageHeader title="订单管理" onAdd={openAdd} />

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {/* Status filter */}
        <div className="flex flex-wrap gap-1">
          {Object.entries(statusMap).map(([value, cfg]) => (
            <button
              key={value}
              onClick={() => handleStatusFilter(value)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                statusFilter === value
                  ? "bg-emerald-600 text-white"
                  : "border border-slate-700 text-slate-400 hover:text-slate-200"
              }`}
            >
              {cfg.label}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <SearchInput
          value={searchTerm}
          onChange={handleSearch}
          placeholder="搜索订单号/项目名称..."
        />
      </div>

      {loading ? <LoadingSpinner /> : data.length === 0 ? <EmptyState message={searchTerm ? "未找到匹配订单" : "暂无订单数据"} /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900">
                <tr>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">订单号</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">类型</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">项目</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">金额</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">状态</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">日期</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">时间段</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o._id} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">{o.orderNo}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full px-2 py-0.5 text-xs bg-slate-500/10 text-slate-300">
                        {o.type === "counselor" ? "咨询" : o.type === "course" ? "课程" : o.type || "-"}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-[160px] truncate text-slate-200">{o.itemTitle || "-"}</td>
                    <td className="px-4 py-3 text-slate-200">¥{(o.price || 0).toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} map={statusMap} />
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{o.date || o.createTime?.slice(0, 10) || "-"}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{o.timeSlot || "-"}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(o)} className="text-xs text-blue-400 hover:underline">编辑</button>
                        <button onClick={() => setDeleteTarget(o._id)} className="text-xs text-red-400 hover:underline">删除</button>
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

      {/* Edit/Create Modal */}
      <Modal
        open={modalOpen}
        title={editingId ? "编辑订单" : "新增订单"}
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
        <InputField label="订单号" value={form.orderNo} onChange={(v) => setForm({ ...form, orderNo: v })} required />
        <div className="grid grid-cols-2 gap-4">
          <SelectField label="类型" value={form.type} onChange={(v) => setForm({ ...form, type: v })} options={[
            { value: "counselor", label: "咨询" }, { value: "course", label: "课程" }, { value: "video", label: "视频课" },
          ]} />
          <SelectField label="状态" value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={
            Object.entries(statusMap).filter(([k]) => k !== "all").map(([k, v]) => ({ value: k, label: v.label }))
          } />
        </div>
        <InputField label="项目名称" value={form.itemTitle} onChange={(v) => setForm({ ...form, itemTitle: v })} required />
        <InputField label="金额(元)" value={form.price} onChange={(v) => setForm({ ...form, price: v })} type="number" />
        <div className="grid grid-cols-2 gap-4">
          <InputField label="预约日期" value={form.date} onChange={(v) => setForm({ ...form, date: v })} placeholder="2024-01-01" />
          <InputField label="时间段" value={form.timeSlot} onChange={(v) => setForm({ ...form, timeSlot: v })} placeholder="09:00-10:00" />
        </div>
        <InputField label="场地" value={form.venue} onChange={(v) => setForm({ ...form, venue: v })} />
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除订单"
        message="确定要删除该订单吗？此操作不可恢复。"
        confirmLabel="删除"
        confirmDanger
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
