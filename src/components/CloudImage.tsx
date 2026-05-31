import { useState, useEffect } from "react";
import { resolveFileUrl, isCloudFileID, getCachedUrl } from "../utils/cloudbase-storage";

interface CloudImageProps {
  src: string;
  alt?: string;
  className?: string;
  /** 未加载时显示的占位符 */
  fallback?: string;
}

/**
 * 智能图片组件：自动将 cloud:// fileID 解析为临时URL
 * 支持 http/https/data URL 直接显示
 * 带内存缓存避免重复解析
 */
export function CloudImage({ src, alt = "", className = "", fallback }: CloudImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string | undefined>(
    isCloudFileID(src) ? getCachedUrl(src) : src
  );
  const [error, setError] = useState(false);

  useEffect(() => {
    // 非 cloud:// 直接使用
    if (!src || !isCloudFileID(src)) {
      setResolvedSrc(src || undefined);
      setError(false);
      return;
    }

    // 已有缓存直接用
    const cached = getCachedUrl(src);
    if (cached) {
      setResolvedSrc(cached);
      return;
    }

    // 异步解析
    let cancelled = false;
    resolveFileUrl(src).then((url) => {
      if (!cancelled) {
        if (url) {
          setResolvedSrc(url);
        } else {
          setError(true);
        }
      }
    });

    return () => { cancelled = true; };
  }, [src]);

  if (error || !resolvedSrc) {
    if (fallback) {
      return <img src={fallback} alt={alt} className={className} />;
    }
    return (
      <div className={`bg-slate-700 flex items-center justify-center text-xs text-slate-500 shrink-0 ${className || "h-10 w-16 rounded"}`}>
        无图
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      onError={() => setError(true)}
    />
  );
}
