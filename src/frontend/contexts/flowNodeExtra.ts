/*
 * @Author: lazychun
 * @Date: 2026-09-14 16:43:30
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 16:43:30
 */
import { createContext, ReactNode } from "react";

// end 节点额外内容渲染函数的上下文。
//
// 由宿主（fat-notes）在 ThinkFlowAdapter 中创建 Provider，传入插件
// （如 fat-monitor）提供的 `renderEndNodeExtra` 渲染函数。EndNodeEdit
// 通过 useContext 读取并在编辑面板底部调用，实现"插件控制内容、宿主
// 负责渲染"的解耦。
//
// 设计意图：
// - 宿主不关心额外内容的具体形式（提示文案、说明、交互组件等）
// - 插件可以访问 flow 上下文决定渲染什么
// - 函数不可序列化，因此不写入 flow 数据，仅作为运行时注入
export type EndNodeExtraRenderer = (ctx: {
  flow: unknown;
}) => ReactNode | null | undefined;

export const EndNodeExtraContext = createContext<EndNodeExtraRenderer | null>(
  null,
);
