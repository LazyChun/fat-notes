/*
 * @Author: lazychun
 * @Date: 2026-09-14 16:43:02
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 16:43:02
 */
import { createContext } from "react";

type AnyFlowNode =
  | LogicFlow.Node
  | LogicFlow.CodeNode
  | LogicFlow.DsAddNode
  | LogicFlow.DsUpdateNode
  | LogicFlow.DsRemoveNode
  | LogicFlow.DsQueryNode
  | LogicFlow.ExpressionNode
  | LogicFlow.FlowNode
  | LogicFlow.HttpNode
  | LogicFlow.IfNode
  | LogicFlow.InNode
  | LogicFlow.InToJson
  | LogicFlow.IterationNode
  | LogicFlow.JsonToOut
  | LogicFlow.ListVarNode
  | LogicFlow.LogNode
  | LogicFlow.LoopNode
  | LogicFlow.MsgReceiveNode
  | LogicFlow.MsgSendNode
  | LogicFlow.OutNode
  | LogicFlow.StartNode
  | LogicFlow.EndNode
  | LogicFlow.EndLoop
  | LogicFlow.ScBrowserOpenWebPageNode
  | LogicFlow.ScBrowserCloseWebPageNode
  | LogicFlow.ScBrowserRefreshWebPageNode
  | LogicFlow.ScBrowserClickWebElementNode
  | LogicFlow.ScBrowserHoverWebElementNode
  | LogicFlow.ScBrowserInputTextNode
  | LogicFlow.ScBrowserSelectWebElementNode
  | LogicFlow.ScBrowserCheckWebElementNode
  | LogicFlow.ScBrowserDragWebElementNode
  | LogicFlow.ScBrowserScrollWebElementNode
  | LogicFlow.ScBrowserGetWebElementDataNode
  | LogicFlow.ScBrowserDownloadFileNode
  | LogicFlow.ScBrowserUploadFileNode
  | LogicFlow.ScMouseClickNode
  | LogicFlow.ScMouseMoveNode
  | LogicFlow.ScScrollNode
  | LogicFlow.ScFindImgNode
  | LogicFlow.ScFindColorNode
  | LogicFlow.ScFindTextNode
  | LogicFlow.ScScreenshotNode
  | LogicFlow.ScKeyboardClickNode
  | LogicFlow.ScInputNode
  | LogicFlow.ScLaunchCloseExeNode
  | LogicFlow.ScOpenFileNode
  | LogicFlow.ScComputerNode
  | LogicFlow.ScWriteToClipboardNode
  | LogicFlow.ScReadFromClipboardNode
  | LogicFlow.ConsoleRunNode
  | LogicFlow.AgentNode
  | LogicFlow.KnowledgeRetrievalNode
  | LogicFlow.LLMNode
  | LogicFlow.TTSNode
  | LogicFlow.ASRNode
  | LogicFlow.QuestionClassificationNode
  | LogicFlow.DocumentExtractorNode
  | LogicFlow.TextNode
  | LogicFlow.VarGroupsNode
  | LogicFlow.WaitNode
  | LogicFlow.ComputerPerformanceNode
  | LogicFlow.MemoryReadNode
  | LogicFlow.MemoryWriteNode
  | LogicFlow.PlayAudioNode
  | LogicFlow.PlayVideoNode
  | LogicFlow.AudioTranscodeNode
  | LogicFlow.VideoTranscodeNode
  | LogicFlow.ImageTranscodeNode;

export type FlowNodePatch = Pick<LogicFlow.Node, "id"> & Partial<AnyFlowNode>;

interface FlowNodeContextType {
  // 更新节点
  onUpdateNode: (node: FlowNodePatch) => void;
  // 批量更新节点
  onUpdateNodes: (nodes: LogicFlow.Node[]) => void;
  // 正在编辑的节点
  node?: LogicFlow.Node;
  // flow信息
  flowConf?: LogicFlow.Flow;
  externalPreNodes?: LogicFlow.Node[];
}

export const FlowNodeContext = createContext<FlowNodeContextType>({
  onUpdateNode: () => {},
  onUpdateNodes: () => {},
  node: undefined,
  flowConf: undefined,
  externalPreNodes: undefined,
});
