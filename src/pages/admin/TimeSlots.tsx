import { useState, useEffect, useCallback } from "react";
import { getDb } from "../../utils/cloudbase";
import { PageHeader, Modal, InputField, SelectField, EmptyState, LoadingSpinner, SearchInput, Pagination, ConfirmDialog } from "../../components/AdminUI";
import { useToast } from "../../components/ToastContext";

interface TimeSlot {
  _id: string;
  counselorId: string;
  counselorName?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  status: string;
}

const PAGE_SIZE = 15;
const dayLabels = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const emptyForm = { counselorId: "", counselorName: "", dayOfWeek: "1", startTime: "09:00", endTime: "10:00", status: "available" };

export default function TimeSlots() {
  const [data, setData] = useState<TimeSlot[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [dayFilter, setDayFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async (page: number) => {
    setLoading(true);
    try {
      const db = getDb();
      let query = db.collection("time_slots");

      // Server-side dayOfWeek filter
      if (dayFilter !== "all") {
        query = query.where({ dayOfWeek: parseInt(dayFilter) });
      }

      const countRes = await query.count();
      setTotal(countRes.total || 0);

      const res = await query.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).get();
      setData((res.data || []) as TimeSlot[]);
    } catch (e) {
      console.error(e);
      toast("加载时间段失败", "error");
    } finally {
      setLoading(false);
    }
  }, [toast, dayFilter]);

  useEffect(() => { load(1); }, [load]);

  const reload = () => load(currentPage);

  const openAdd = () => { setEditingId(null); setForm(emptyForm); setModalOpen(true); };

  const openEdit = (t: TimeSlot) => {
    setEditingId(t._id);
    setForm({
      counselorId: t.counselorId || "",
      counselorName: t.counselorName || "",
      dayOfWeek: String(t.dayOfWeek ?? 1),
      startTime: t.startTime || "09:00",
      endTime: t.endTime || "10:00",
      status: t.status || "available",
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.counselorId) {
      toast("请填写咨询师ID", "warning");
      return;
    }
    setSaving(true);
    try {
      const db = getDb();
      const payload: Record<string, unknown> = {
        counselorId: form.counselorId,
        counselorName: form.counselorName,
        dayOfWeek: parseInt(form.dayOfWeek),
        startTime: form.startTime,
        endTime: form.endTime,
        status: form.status,
      };
      if (editingId) {
        await db.collection("time_slots").doc(editingId).update(payload);
        toast("时间段更新成功", "success");
      } else {
        await db.collection("time_slots").add(payload);
        toast("时间段创建成功", "success");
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
      await db.collection("time_slots").doc(deleteTarget).remove();
      toast("时间段已删除", "success");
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
      (t) =>
        t.counselorId?.toLowerCase().includes(term) ||
        t.counselorName?.toLowerCase().includes(term)
    );
  }

  const displayTotal = searchTerm ? filtered.length : total;
  const totalPages = Math.ceil(displayTotal / PAGE_SIZE);
  const safePage = Math.min(currentPage, Math.max(1, totalPages || 1));

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    load(page);
  };

  const handleDayFilter = (v: string) => {
    setDayFilter(v);
    setCurrentPage(1);
  };

  const handleSearch = (v: string) => {
    setSearchTerm(v);
    if (currentPage !== 1) { setCurrentPage(1); load(1); }
  };

  return (
    <div>
      <PageHeader title="时间段管理" onAdd={openAdd} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 flex-wrap">
          {[{ value: "all", label: "全部" }, ...dayLabels.map((l, i) => ({ value: String(i), label: l }))].map((f) => (
            <button
              key={f.value}
              onClick={() => handleDayFilter(f.value)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                dayFilter === f.value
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
          placeholder="搜索咨询师ID/名称..."
        />
        <span className="text-xs text-slate-500">共 {displayTotal} 条</span>
      </div>

      {loading ? <LoadingSpinner /> : data.length === 0 ? <EmptyState message={dayFilter !== "all" || searchTerm ? "未找到匹配时间段" : "暂无时间段数据"} /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900">
                <tr>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">咨询师</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">星期</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">开始时间</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">结束时间</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">状态</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={t._id} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                    <td className="px-4 py-3 text-slate-200 text-xs">
                      {t.counselorName || (t.counselorId?.slice(0, 16) + "...")}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-xs text-slate-300">
                        {dayLabels[t.dayOfWeek] || t.dayOfWeek}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-200 font-mono text-xs">{t.startTime}</td>
                    <td className="px-4 py-3 text-slate-200 font-mono text-xs">{t.endTime}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${
                        t.status === "available" ? "bg-emerald-500/10 text-emerald-400" : "bg-yellow-500/10 text-yellow-400"
                      }`}>
                        {t.status === "available" ? "可用" : "已预约"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(t)} className="text-xs text-blue-400 hover:underline">编辑</button>
                        <button onClick={() => setDeleteTarget(t._id)} className="text-xs text-red-400 hover:underline">删除</button>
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
        title={editingId ? "编辑时间段" : "新增时间段"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">取消</button>
            <button onClick={handleSave} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50">{saving ? "保存中..." : "保存"}</button>
          </>
        }
      >
        <InputField label="咨询师ID" value={form.counselorId} onChange={(v) => setForm({ ...form, counselorId: v })} required />
        <InputField label="咨询师姓名" value={form.counselorName} onChange={(v) => setForm({ ...form, counselorName: v })} />
        <SelectField label="星期" value={form.dayOfWeek} onChange={(v) => setForm({ ...form, dayOfWeek: v })} options={
          dayLabels.map((l, i) => ({ value: String(i), label: l }))
        } />
        <div className="grid grid-cols-2 gap-4">
          <InputField label="开始时间" value={form.startTime} onChange={(v) => setForm({ ...form, startTime: v })} placeholder="HH:mm" />
          <InputField label="结束时间" value={form.endTime} onChange={(v) => setForm({ ...form, endTime: v })} placeholder="HH:mm" />
        </div>
        <SelectField label="状态" value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={[
          { value: "available", label: "可用" }, { value: "booked", label: "已预约" },
        ]} />
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除时间段"
        message="确定要删除该时间段吗？此操作不可恢复。"
        confirmLabel="删除"
        confirmDanger
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
