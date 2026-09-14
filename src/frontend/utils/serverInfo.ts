/*
 * 后端服务端口信息
 * 实际端口由 Python 端启动时解析（端口被占用时自动切换为可用端口），
 * 并通过 UI 服务器注入到 index.html 的 window.__FAT_SERVER_PORT__。
 * 未注入时（如直接用浏览器访问构建产物）回退到默认端口。
 */
export const DEFAULT_SERVER_PORT = 8022;

export const getServerPort = (): number => {
  const port = Number(
    typeof window !== "undefined" ? window.__FAT_SERVER_PORT__ : undefined,
  );
  return Number.isFinite(port) && port > 0 ? port : DEFAULT_SERVER_PORT;
};

export const getServerBase = (): string =>
  `http://localhost:${getServerPort()}`;

export const getServerWsBase = (): string =>
  `ws://localhost:${getServerPort()}`;
