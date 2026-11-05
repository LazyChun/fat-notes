/**
 * 把插件 registerBlockType 上的 configDoc 同步到宿主后端。
 * 后端的「查询卡片配置说明」MCP 读取这份数据。
 *
 * 不从 registry 反向取值，避免两个模块互相引用时类型检查看不到导出。
 */
import requests from "@/utils/requests";
import type { BlockConfigDoc } from "./types";

type ConfigDocSource = (pluginId: string) => BlockConfigDoc[];

let readConfigDocs: ConfigDocSource = () => [];
const pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;
let installed = false;

/** registry 在加载时把当前已注册的 configDoc 提供过来。 */
export function bindBlockConfigDocSource(source: ConfigDocSource): void {
  readConfigDocs = source;
}

export function notifyBlockConfigDocs(pluginId: string): void {
  if (!pluginId) {
    return;
  }
  pending.add(pluginId);
  if (!installed) {
    return;
  }
  if (timer) {
    clearTimeout(timer);
  }
  timer = setTimeout(() => {
    const ids = Array.from(pending);
    pending.clear();
    timer = undefined;
    void flush(ids);
  }, 50);
}

async function flush(pluginIds: string[]): Promise<void> {
  await Promise.all(
    pluginIds.map(async (pluginId) => {
      const docs = readConfigDocs(pluginId).map((doc: BlockConfigDoc) =>
        JSON.parse(JSON.stringify(doc)),
      );
      try {
        await requests.post("app/block/syncConfigDocs", { pluginId, docs });
      } catch (error) {
        console.warn("[fat-notes] sync block config docs failed", pluginId, error);
      }
    }),
  );
}

export function installBlockConfigDocSync(): void {
  if (installed) {
    return;
  }
  installed = true;
  if (pending.size > 0) {
    notifyBlockConfigDocs(Array.from(pending)[0]);
  }
}
