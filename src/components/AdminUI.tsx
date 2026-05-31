import { type ReactNode, useState, useRef } from "react";
import { uploadFile } from "../utils/cloudbase-storage";
import { CloudImage } from "./CloudImage";

/* ============================================================
 *  Modal
 * ============================================================ */
interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}

export function Modal({ open, title, onClose, children, footer, size = "md" }: ModalProps) {
  if (!open) return null;
  const sizeClass = size === "sm" ? "max-w-sm" : size === "lg" ? "max-w-2xl" : "max-w-lg";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className={`relative max-h-[85vh] w-full ${sizeClass} overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 shadow-2xl`}>
        <div className="flex items-center justify-between border-b border-slate-700 px-6 py-4">
          <h3 className="text-base font-semibold text-slate-100">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-xl leading-none">&times;</button>
        </div>
        <div className="px-6 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-3 border-t border-slate-700 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

/* ============================================================
 *  Confirm Dialog
 * ============================================================ */
interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  confirmDanger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel = "确定", confirmDanger, loading, onConfirm, onCancel }: ConfirmDialogProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onCancel} />
      <div className="relative w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="border-b border-slate-700 px-6 py-4">
          <h3 className="text-base font-semibold text-slate-100">{title}</h3>
        </div>
        <div className="px-6 py-4">
          <p className="text-sm text-slate-300">{message}</p>
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-700 px-6 py-4">
          <button onClick={onCancel} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">取消</button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
              confirmDanger ? "bg-red-600 hover:bg-red-500" : "bg-emerald-600 hover:bg-emerald-500"
            }`}
          >
            {loading ? "处理中..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 *  Input Field
 * ============================================================ */
interface InputFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
  textarea?: boolean;
}

export function InputField({ label, value, onChange, placeholder, type = "text", required }: InputFieldProps & { textarea?: never }) {
  return (
    <div className="mb-4">
      <label className="mb-1 block text-xs font-medium text-slate-400">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-emerald-500"
      />
    </div>
  );
}

/* ============================================================
 *  Textarea Field
 * ============================================================ */
export function TextareaField({ label, value, onChange, placeholder, required }: InputFieldProps & { textarea: true }) {
  return (
    <div className="mb-4">
      <label className="mb-1 block text-xs font-medium text-slate-400">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={3}
        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-emerald-500 resize-none"
      />
    </div>
  );
}

/* ============================================================
 *  Select Field
 * ============================================================ */
interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}

export function SelectField({ label, value, onChange, options }: SelectFieldProps) {
  return (
    <div className="mb-4">
      <label className="mb-1 block text-xs font-medium text-slate-400">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

/* ============================================================
 *  Page Header
 * ============================================================ */
export function PageHeader({ title, onAdd }: { title: string; onAdd?: () => void }) {
  return (
    <div className="mb-6 flex items-center justify-between">
      <h2 className="text-lg font-bold text-slate-100">{title}</h2>
      {onAdd && (
        <button onClick={onAdd} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 transition-colors">
          + 新增
        </button>
      )}
    </div>
  );
}

/* ============================================================
 *  Empty State
 * ============================================================ */
export function EmptyState({ message }: { message: string }) {
  return (
    <div className="py-16 text-center">
      <span className="text-4xl">📭</span>
      <p className="mt-3 text-sm text-slate-400">{message}</p>
    </div>
  );
}

/* ============================================================
 *  Loading Spinner
 * ============================================================ */
export function LoadingSpinner() {
  return (
    <div className="flex justify-center py-16">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
    </div>
  );
}

/* ============================================================
 *  Search Input
 * ============================================================ */
interface SearchInputProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}

export function SearchInput({ value, onChange, placeholder = "搜索..." }: SearchInputProps) {
  return (
    <div className="relative">
      <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full max-w-xs rounded-lg border border-slate-700 bg-slate-800 py-2 pl-10 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-emerald-500"
      />
    </div>
  );
}

/* ============================================================
 *  Pagination
 * ============================================================ */
interface PaginationProps {
  current: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
}

export function Pagination({ current, total, pageSize, onChange }: PaginationProps) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  const delta = 2;
  const left = Math.max(2, current - delta);
  const right = Math.min(totalPages - 1, current + delta);

  pages.push(1);
  if (left > 2) pages.push(-1);
  for (let i = left; i <= right; i++) pages.push(i);
  if (right < totalPages - 1) pages.push(-2);
  if (totalPages > 1) pages.push(totalPages);

  return (
    <div className="mt-4 flex items-center justify-between text-sm">
      <span className="text-slate-400">
        共 {total} 条，第 {current}/{totalPages} 页
      </span>
      <div className="flex gap-1">
        <button
          onClick={() => onChange(current - 1)}
          disabled={current <= 1}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-400 hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          上一页
        </button>
        {pages.map((p, i) =>
          p < 0 ? (
            <span key={p} className="px-2 py-1.5 text-slate-600">...</span>
          ) : (
            <button
              key={p}
              onClick={() => onChange(p)}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                p === current
                  ? "bg-emerald-600 text-white"
                  : "border border-slate-700 text-slate-400 hover:bg-slate-800"
              }`}
            >
              {p}
            </button>
          )
        )}
        <button
          onClick={() => onChange(current + 1)}
          disabled={current >= totalPages}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-400 hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          下一页
        </button>
      </div>
    </div>
  );
}

/* ============================================================
 *  File Upload (CloudBase Cloud Storage)
 * ============================================================ */
interface UploadFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  accept?: string;
  /** Cloud storage upload path prefix, e.g. "counselors" or "courses" */
  cloudPath?: string;
}

export function UploadField({ label, value, onChange, accept = "image/*", cloudPath }: UploadFieldProps) {
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleCloudUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert("文件大小不能超过 10MB");
      return;
    }
    if (!cloudPath) {
      // Fallback: base64 for backwards compatibility
      const reader = new FileReader();
      reader.onload = () => onChange(reader.result as string);
      reader.readAsDataURL(file);
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const cloudFilePath = `${cloudPath}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { fileID } = await uploadFile(file, cloudFilePath);
      // 存储 fileID（cloud://...），而非临时URL。展示时由 CloudImage 动态解析。
      onChange(fileID);
    } catch (err) {
      console.error("Upload failed:", err);
      alert("上传失败，请重试");
    } finally {
      setUploading(false);
      // Reset file input so same file can be re-selected
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="mb-4">
      <label className="mb-1 block text-xs font-medium text-slate-400">{label}</label>
      <div className="flex items-start gap-3">
        {value && (
          <CloudImage src={value} alt="预览" className="h-20 w-20 rounded-lg border border-slate-700 object-cover" />
        )}
        <div className="flex-1">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="输入图片URL或点击上传到云存储"
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-emerald-500"
          />
          <label className={`mt-2 inline-block rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-400 hover:bg-slate-800 ${uploading ? "cursor-wait opacity-60" : "cursor-pointer"}`}>
            {uploading ? "上传中..." : cloudPath ? "上传到云存储" : "上传图片(base64)"}
            <input ref={fileRef} type="file" accept={accept} onChange={handleCloudUpload} disabled={uploading} className="hidden" />
          </label>
          <span className="ml-2 text-xs text-slate-600">支持 JPG/PNG/WebP，≤10MB{cloudPath ? "，上传至云存储" : ""}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 *  Status Badge (reusable tiny tag)
 * ============================================================ */
interface StatusBadgeProps {
  status: string;
  map: Record<string, { label: string; className: string }>;
}

export function StatusBadge({ status, map }: StatusBadgeProps) {
  const cfg = map[status] || { label: status, className: "bg-slate-500/10 text-slate-400" };
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}
