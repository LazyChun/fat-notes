/*
 * React 绑定：订阅 bespoke 插件贡献注册表（pluginSdk/registry）的版本号。
 *
 * 插件异步加载/卸载会触发 registry notify()，版本号 +1。凡渲染结果依赖
 * 注册表内容（如 flow.getSysNodeTypes 合并插件节点类型）的组件调用本
 * hook，即可在插件注册/注销时自动重渲染。
 */
import { useSyncExternalStore } from "react";
import { getRegistryVersion, subscribe } from "@/pluginSdk/registry";

/** 适配 useSyncExternalStore：subscribe 返回 Disposable，需要转成 () => void。 */
const subscribeVersion = (onStoreChange: () => void): (() => void) => {
  const d = subscribe(onStoreChange);
  return () => d.dispose();
};

const usePluginRegistryVersion = (): number => {
  return useSyncExternalStore(
    subscribeVersion,
    getRegistryVersion,
    getRegistryVersion,
  );
};

export default usePluginRegistryVersion;
