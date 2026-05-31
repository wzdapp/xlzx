import { getApp } from "./cloudbase";

/**
 * 上传文件到云存储，返回 fileID（cloud://...）
 */
export async function uploadFile(
  file: File,
  cloudPath: string,
  onProgress?: (pct: number) => void
): Promise<{ fileID: string }> {
  const app = getApp();

  const result = await app.uploadFile({
    cloudPath,
    filePath: file,
    onUploadProgress: onProgress
      ? ({ loaded, total }: { loaded: number; total: number }) => {
          onProgress(Math.round((loaded * 100) / total));
        }
      : undefined,
  });

  return { fileID: result.fileID };
}

/**
 * 将 fileID 或临时 URL 转换为可显示的 URL
 * - 如果是 cloud:// 格式，调用 getTempFileURL 获取临时链接（有效期 2 小时）
 * - 如果已经是 http/https URL，直接返回
 * - 空值返回 undefined
 *
 * 注意：临时 URL 2小时后过期。前端建议做内存缓存以复用。
 */
const urlCache = new Map<string, { url: string; expiry: number }>();

export async function resolveFileUrl(fileIDOrUrl: string): Promise<string | undefined> {
  if (!fileIDOrUrl) return undefined;

  // 如果已经是 http/https URL，直接返回
  if (fileIDOrUrl.startsWith("http://") || fileIDOrUrl.startsWith("https://")) {
    return fileIDOrUrl;
  }

  // data: URL 直接返回
  if (fileIDOrUrl.startsWith("data:")) {
    return fileIDOrUrl;
  }

  // cloud:// fileID，检查缓存
  const cached = urlCache.get(fileIDOrUrl);
  if (cached && cached.expiry > Date.now()) {
    return cached.url;
  }

  try {
    const app = getApp();
    const urlResult = await app.getTempFileURL({
      fileList: [fileIDOrUrl],
      maxAge: 7200, // 2小时
    });

    const fileItem = urlResult.fileList?.[0];
    if (!fileItem) {
      console.warn("[resolveFileUrl] getTempFileURL 返回空 fileList:", fileIDOrUrl);
      return undefined;
    }

    // 兼容新老SDK字段名
    const resolvedUrl = fileItem.tempFileURL || fileItem.download_url || "";

    if (resolvedUrl) {
      // 缓存90分钟（比2小时有效期短一点，确保不过期）
      urlCache.set(fileIDOrUrl, { url: resolvedUrl, expiry: Date.now() + 90 * 60 * 1000 });
      return resolvedUrl;
    }

    console.warn("[resolveFileUrl] 无法解析 URL:", fileIDOrUrl, fileItem);
    return undefined;
  } catch (err) {
    console.error("[resolveFileUrl] 解析失败:", fileIDOrUrl, err);
    return undefined;
  }
}

/**
 * 判断一个字符串是否为 cloud:// fileID 格式
 */
export function isCloudFileID(value: string): boolean {
  return value.startsWith("cloud://");
}

/**
 * 获取已缓存的 URL（同步），避免闪烁
 */
export function getCachedUrl(fileID: string): string | undefined {
  const cached = urlCache.get(fileID);
  if (cached && cached.expiry > Date.now()) {
    return cached.url;
  }
  return undefined;
}
