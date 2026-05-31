import { useState, useEffect, useCallback } from "react";
import { getDb } from "../../utils/cloudbase";
import { PageHeader, Modal, InputField, TextareaField, SelectField, UploadField, EmptyState, LoadingSpinner, SearchInput, Pagination, ConfirmDialog } from "../../components/AdminUI";
import { CloudImage } from "../../components/CloudImage";
import { useToast } from "../../components/ToastContext";

interface Course {
  _id: string;
  title: string;
  type: string;
  category: string;
  price: number;
  status: string;
  instructor: string;
  duration: string;
  cover: string;
  description: string;
  _openid?: string;
}

const PAGE_SIZE = 12;

const emptyForm = { title: "", type: "public", category: "", price: "", status: "upcoming", instructor: "", duration: "", cover: "", description: "" };

const statusOptions = [
  { value: "upcoming", label: "预告" },
  { value: "ongoing", label: "进行中" },
  { value: "completed", label: "已结束" },
];

export default function Courses() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [videos, setVideos] = useState<Course[]>([]);
  const [courseTotal, setCourseTotal] = useState(0);
  const [videoTotal, setVideoTotal] = useState(0);
  const [activeTab, setActiveTab] = useState<"course" | "video">("course");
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
      const collName = activeTab === "course" ? "courses" : "video_courses";
      const coll = db.collection(collName);

      const countRes = await coll.count();
      const cnt = countRes.total || 0;

      const res = await coll
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .get();
      const list = (res.data || []) as Course[];

      if (activeTab === "course") {
        setCourses(list);
        setCourseTotal(cnt);
      } else {
        setVideos(list);
        setVideoTotal(cnt);
      }
    } catch (e) {
      console.error(e);
      toast("加载课程失败", "error");
    } finally {
      setLoading(false);
    }
  }, [activeTab, toast]);

  useEffect(() => { load(1); }, [load]);

  const reload = () => load(currentPage);

  const collectionName = activeTab === "course" ? "courses" : "video_courses";

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...emptyForm, type: activeTab === "course" ? "public" : "video" });
    setModalOpen(true);
  };

  const openEdit = (c: Course) => {
    setEditingId(c._id);
    setForm({
      title: c.title || "", type: c.type || "", category: c.category || "",
      price: c.price ? String(c.price) : "", status: c.status || "upcoming",
      instructor: c.instructor || "", duration: c.duration || "",
      cover: c.cover || "", description: c.description || "",
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.title) {
      toast("请填写标题", "warning");
      return;
    }
    setSaving(true);
    try {
      const db = getDb();
      const payload: Record<string, unknown> = {
        title: form.title, type: form.type, category: form.category,
        price: parseFloat(form.price) || 0, status: form.status,
        instructor: form.instructor, duration: form.duration,
        cover: form.cover, description: form.description,
      };
      if (editingId) {
        await db.collection(collectionName).doc(editingId).update(payload);
        toast("课程更新成功", "success");
      } else {
        await db.collection(collectionName).add({ ...payload, createTime: new Date().toISOString() });
        toast("课程创建成功", "success");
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
      await db.collection(collectionName).doc(deleteTarget).remove();
      toast("已删除", "success");
      setDeleteTarget(null);
      reload();
    } catch (e) {
      console.error(e);
      toast("删除失败", "error");
    } finally {
      setDeleting(false);
    }
  };

  const list = activeTab === "course" ? courses : videos;
  const rawTotal = activeTab === "course" ? courseTotal : videoTotal;

  // Client-side text search
  let filtered = list;
  if (searchTerm.trim()) {
    const term = searchTerm.toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.title?.toLowerCase().includes(term) ||
        c.category?.toLowerCase().includes(term) ||
        c.instructor?.toLowerCase().includes(term)
    );
  }

  const displayTotal = searchTerm ? filtered.length : rawTotal;
  const totalPages = Math.ceil(displayTotal / PAGE_SIZE);
  const safePage = Math.min(currentPage, Math.max(1, totalPages || 1));

  const handleTabChange = (t: "course" | "video") => {
    setActiveTab(t);
    setCurrentPage(1);
    setSearchTerm("");
  };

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

  return (
    <div>
      <PageHeader title="课程管理" onAdd={openAdd} />

      {/* Tabs */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
          {(["course", "video"] as const).map((t) => (
            <button
              key={t}
              onClick={() => handleTabChange(t)}
              className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors ${
                activeTab === t ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t === "course" ? "公开课" : "视频课"}
            </button>
          ))}
        </div>
        <SearchInput
          value={searchTerm}
          onChange={handleSearch}
          placeholder="搜索标题/分类/讲师..."
        />
        <span className="text-xs text-slate-500">共 {displayTotal} 个</span>
      </div>

      {loading ? <LoadingSpinner /> : list.length === 0 ? <EmptyState message={searchTerm ? "未找到匹配课程" : `暂无${activeTab === "course" ? "公开课" : "视频课"}数据`} /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 custom-scrollbar">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900">
                <tr>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">封面</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">标题</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">分类</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">价格</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">状态</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">讲师</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-400">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c._id} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                    <td className="px-4 py-3">
                      {c.cover ? (
                        <CloudImage src={c.cover} alt="" className="h-10 w-16 rounded object-cover border border-slate-700" />
                      ) : (
                        <div className="h-10 w-16 rounded bg-slate-700 flex items-center justify-center text-xs text-slate-500">无图</div>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-[200px] truncate text-slate-200">{c.title}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{c.category || "-"}</td>
                    <td className="px-4 py-3 text-slate-200">¥{(c.price || 0).toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${
                        c.status === "upcoming" ? "bg-blue-500/10 text-blue-400" :
                        c.status === "ongoing" ? "bg-emerald-500/10 text-emerald-400" :
                        "bg-slate-500/10 text-slate-400"
                      }`}>
                        {statusOptions.find((s) => s.value === c.status)?.label || c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{c.instructor || "-"}</td>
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

      <Modal
        open={modalOpen}
        title={editingId ? "编辑课程" : "新增课程"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">取消</button>
            <button onClick={handleSave} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50">{saving ? "保存中..." : "保存"}</button>
          </>
        }
      >
        <UploadField label="封面图" value={form.cover} onChange={(v) => setForm({ ...form, cover: v })} cloudPath="courses" />
        <InputField label="标题" value={form.title} onChange={(v) => setForm({ ...form, title: v })} required />
        <InputField label="分类" value={form.category} onChange={(v) => setForm({ ...form, category: v })} placeholder="如：情绪管理、亲子关系" />
        <div className="grid grid-cols-2 gap-4">
          <InputField label="价格(元)" value={form.price} onChange={(v) => setForm({ ...form, price: v })} type="number" />
          <InputField label="时长" value={form.duration} onChange={(v) => setForm({ ...form, duration: v })} placeholder="如：60分钟" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <SelectField label="状态" value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={statusOptions} />
          <InputField label="讲师" value={form.instructor} onChange={(v) => setForm({ ...form, instructor: v })} />
        </div>
        <TextareaField label="简介" value={form.description} onChange={(v) => setForm({ ...form, description: v })} textarea />
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除课程"
        message="确定要删除该课程吗？此操作不可恢复。"
        confirmLabel="删除"
        confirmDanger
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
