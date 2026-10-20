/**
 * 当前 pywebview 窗口 uid。
 * 由 UI 进程在窗口 loaded 后注入 window.__FAT_WINDOW_UID__；
 * 未注入时（浏览器直开构建产物）回退到 master。
 */
export const getWindowUid = (): string => {
  const uid =
    typeof window !== "undefined" ? window.__FAT_WINDOW_UID__ : undefined;
  return typeof uid === "string" && uid ? uid : "master";
};
