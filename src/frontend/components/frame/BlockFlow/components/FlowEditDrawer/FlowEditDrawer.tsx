import React, { useMemo, useEffect, useCallback, useRef } from "react";
import { Drawer, Form } from "antd";
import styles from "./FlowEditDrawer.less";
import classNames from "classnames";
import { flow, color as colorUtils, basic } from "utils";
import {
  WaitNodeEdit,
  TextNodeEdit,
  IfNodeEdit,
  HttpNodeEdit,
  CodeNodeEdit,
  InNodeEdit,
  LogNodeEdit,
  MsgReceiveNodeEdit,
  MsgSendNodeEdit,
  OutNodeEdit,
  StartNodeEdit,
  EndNodeEdit,
  BlockFlowEditHeader,
  JsonToOutNodeEdit,
  InToJsonNodeEdit,
  VarGroupsNodeEdit,
  DsAddNodeEdit,
  DsQueryNodeEdit,
  DsRemoveNodeEdit,
  DsUpdateNodeEdit,
  EtlFlowNodeEdit,
  ScreenTaskNodeEdit,
  ExpressionNodeEdit,
  LoopNodeEdit,
  IterationNodeEdit,
  ListVarNodeEdit,
  ScBrowserCheckWebElementNodeEdit,
  ScBrowserClickWebElementNodeEdit,
  ScBrowserHoverWebElementNodeEdit,
  ScBrowserInputTextNodeEdit,
  ScBrowserSelectWebElementNodeEdit,
  ScBrowserDragWebElementNodeEdit,
  ScBrowserScrollWebElementNodeEdit,
  ScBrowserGetWebElementDataNodeEdit,
  ScBrowserOpenWebPageNodeEdit,
  ScBrowserCloseWebPageNodeEdit,
  ScBrowserRefreshWebPageNodeEdit,
  ScBrowserDownloadFileNodeEdit,
  ScBrowserUploadFileNodeEdit,
  ScMouseClickNodeEdit,
  ScMouseMoveNodeEdit,
  ScScrollNodeEdit,
  ScKeyboardClickNodeEdit,
  ScFindImgNodeEdit,
  ScFindColorNodeEdit,
  ScFindTextNodeEdit,
  ScScreenshotNodeEdit,
  ScInputNodeEdit,
  ScLaunchCloseExeNodeEdit,
  ScOpenFileNodeEdit,
  ScComputerNodeEdit,
  ScWriteToClipboardNodeEdit,
  ScReadFromClipboardNodeEdit,
  ConsoleRunNodeEdit,
  ThinkFlowNodeEdit,
  AgentNodeEdit,
  LLMNodeEdit,
  QuestionClassificationNodeEdit,
  KnowledgeRetrievalNodeEdit,
  DocumentExtractorNodeEdit,
  ComputerPerformanceNodeEdit,
  MemoryWriteNodeEdit,
  MemoryReadNodeEdit,
  TTSNodeEdit,
  ASRNodeEdit,
  PlayAudioNodeEdit,
  PlayVideoNodeEdit,
  AudioTranscodeNodeEdit,
  VideoTranscodeNodeEdit,
  ImageTranscodeNodeEdit,
  AnnotationNodeEdit,
  RichTextNodeEdit,
  BackdropNodeEdit,
  DrawingBoardNodeEdit,
} from "./components";
import { Switch, Case } from "react-if";
import { FlowNodeContext, FlowNodePatch } from "contexts";

interface FlowEditDrawerProps {
  editNode?: LogicFlow.Node;
  onClose: () => void;
  flowConf: LogicFlow.Flow;
  externalPreNodes?: LogicFlow.Node[];
  onUpdateNodes: (newNodes: LogicFlow.Node[]) => void;
  onDeleteNode?: (nodeId: string) => void;
  onUpdateNodeName?: (nodeId: string, name: string) => void;
  onShowLog?: (nodeId: string, runResult: any) => void;
  runResult?: any;
  flowStyle?: Block.FlowStyle;
}

const FlowEditDrawer = (props: FlowEditDrawerProps) => {
  const {
    editNode,
    onClose,
    onUpdateNodeName,
    onDeleteNode,
    onUpdateNodes,
    flowConf,
    externalPreNodes,
    onShowLog,
    runResult,
    flowStyle,
  } = props;
  const latestNodesRef = useRef<LogicFlow.Node[]>(flowConf.nodes);
  useEffect(() => {
    latestNodesRef.current = flowConf.nodes;
  }, [flowConf.nodes]);
  const handleUpdateNode = useCallback(
    (patch: FlowNodePatch) => {
      const baseNodes = latestNodesRef.current;
      const newNodes = baseNodes.map((n) =>
        n.id === patch.id ? { ...n, ...patch } : n,
      );
      latestNodesRef.current = newNodes;
      onUpdateNodes(newNodes);
    },
    [onUpdateNodes],
  );
  const drawerClass = useMemo(() => `flow-edit-drawer-${basic.uuid()}`, []);

  // Handle click outside to close the drawer
  useEffect(() => {
    if (!editNode) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target;
      if (!(target instanceof Element)) return;

      // 1. Check if click is inside the drawer
      const drawerEl = document.querySelector(`.${drawerClass}`);
      if (drawerEl && drawerEl.contains(target)) return;

      const antDrawerEl = target.closest(".ant-drawer");
      if (antDrawerEl && !antDrawerEl.classList.contains(drawerClass)) return;

      // 2. Check if click is on a Flow node (x6-node)
      if (target.closest(".x6-node")) return;

      // 3. Check if click is on common Ant Design portals (Select, DatePicker, Popover, etc.)
      // These elements are rendered in document.body, outside the drawer DOM tree.
      if (
        target.closest(".ant-select-dropdown") ||
        target.closest(".ant-picker-dropdown") ||
        target.closest(".ant-popover") ||
        target.closest(".ant-tooltip") ||
        target.closest(".ant-message") ||
        target.closest(".ant-notification") ||
        target.closest(".ant-modal") ||
        target.closest(".ant-dropdown") ||
        target.closest(".ant-cascader-dropdown")
      ) {
        return;
      }

      onClose();
    };

    // Use mousedown to capture the event before other handlers if needed,
    // but click is usually safer for "completed" actions.
    // However, mousedown feels snappier for "dismissal".
    // Let's use mousedown to match typical "click-away" behavior.
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [editNode, onClose, drawerClass]);

  const sysType = useMemo(() => {
    const types = flow.getSysNodeTypes();
    return types.find((t) => t.type === editNode?.type?.valueOf());
  }, [editNode?.type]);
  const headerBgColor = useMemo(() => {
    return colorUtils.createGradientBg(sysType?.color);
  }, [sysType?.color]);

  return (
    <Drawer
      open={!!editNode}
      onClose={onClose}
      closable={false}
      size={460}
      title={
        <BlockFlowEditHeader
          onUpdateNodeName={onUpdateNodeName}
          nodeInfo={editNode}
          onDeleteNode={onDeleteNode}
          color={sysType?.color}
          onClose={onClose}
          onShowLog={onShowLog}
          runResult={runResult}
          flowStyle={flowStyle}
        />
      }
      styles={{
        header: { background: headerBgColor },
        body: {
          paddingTop: 8,
          paddingBottom: 8,
          paddingLeft: 0,
          paddingRight: 0,
        },
      }}
      mask={false}
      destroyOnHidden
      className={classNames(styles.container, drawerClass)}
    >
      <FlowNodeContext.Provider
        value={{
          onUpdateNode: handleUpdateNode,
          node: editNode,
          flowConf,
          externalPreNodes,
          onUpdateNodes,
        }}
      >
        <Form>
          <Switch>
            <Case condition={editNode?.type === "text"}>
              <TextNodeEdit />
            </Case>
            <Case condition={editNode?.type === "in"}>
              <InNodeEdit />
            </Case>
            <Case condition={editNode?.type === "out"}>
              <OutNodeEdit />
            </Case>
            <Case condition={editNode?.type === "http"}>
              <HttpNodeEdit />
            </Case>
            <Case condition={editNode?.type === "code"}>
              <CodeNodeEdit />
            </Case>
            <Case condition={editNode?.type === "msgSend"}>
              <MsgSendNodeEdit />
            </Case>
            <Case condition={editNode?.type === "msgReceive"}>
              <MsgReceiveNodeEdit />
            </Case>
            <Case condition={editNode?.type === "wait"}>
              <WaitNodeEdit />
            </Case>
            <Case condition={editNode?.type === "log"}>
              <LogNodeEdit />
            </Case>
            <Case condition={editNode?.type === "if"}>
              <IfNodeEdit />
            </Case>
            <Case condition={editNode?.type === "start"}>
              <StartNodeEdit />
            </Case>
            <Case condition={editNode?.type === "end"}>
              <EndNodeEdit />
            </Case>
            <Case condition={editNode?.type === "jsonToOut"}>
              <JsonToOutNodeEdit />
            </Case>
            <Case condition={editNode?.type === "inToJson"}>
              <InToJsonNodeEdit />
            </Case>
            <Case condition={editNode?.type === "variableGroups"}>
              <VarGroupsNodeEdit />
            </Case>
            <Case condition={editNode?.type === "dsAdd"}>
              <DsAddNodeEdit />
            </Case>
            <Case condition={editNode?.type === "dsDelete"}>
              <DsRemoveNodeEdit />
            </Case>
            <Case condition={editNode?.type === "dsUpdate"}>
              <DsUpdateNodeEdit />
            </Case>
            <Case condition={editNode?.type === "dsQuery"}>
              <DsQueryNodeEdit />
            </Case>
            <Case condition={editNode?.type === "screenTask"}>
              <ScreenTaskNodeEdit />
            </Case>
            <Case condition={editNode?.type === "etlFlow"}>
              <EtlFlowNodeEdit />
            </Case>
            <Case condition={editNode?.type === "expression"}>
              <ExpressionNodeEdit />
            </Case>
            <Case condition={editNode?.type === "loop"}>
              <LoopNodeEdit />
            </Case>
            <Case condition={editNode?.type === "iteration"}>
              <IterationNodeEdit />
            </Case>
            <Case condition={editNode?.type === "listVar"}>
              <ListVarNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserCheckWebElement"}>
              <ScBrowserCheckWebElementNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserClickWebElement"}>
              <ScBrowserClickWebElementNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserHoverWebElement"}>
              <ScBrowserHoverWebElementNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserInputText"}>
              <ScBrowserInputTextNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserSelectWebElement"}>
              <ScBrowserSelectWebElementNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserDragWebElement"}>
              <ScBrowserDragWebElementNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserScrollWebElement"}>
              <ScBrowserScrollWebElementNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserGetWebElementData"}>
              <ScBrowserGetWebElementDataNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserOpenWebPage"}>
              <ScBrowserOpenWebPageNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserRefreshWebPage"}>
              <ScBrowserRefreshWebPageNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserCloseWebPage"}>
              <ScBrowserCloseWebPageNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserDownloadFile"}>
              <ScBrowserDownloadFileNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scBrowserUploadFile"}>
              <ScBrowserUploadFileNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scMouseClick"}>
              <ScMouseClickNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scMouseMove"}>
              <ScMouseMoveNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scScroll"}>
              <ScScrollNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scKeyboardClick"}>
              <ScKeyboardClickNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scFindImg"}>
              <ScFindImgNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scFindColor"}>
              <ScFindColorNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scFindText"}>
              <ScFindTextNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scScreenshot"}>
              <ScScreenshotNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scInput"}>
              <ScInputNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scLaunchCloseExe"}>
              <ScLaunchCloseExeNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scOpenFile"}>
              <ScOpenFileNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scComputer"}>
              <ScComputerNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scWriteToClipboard"}>
              <ScWriteToClipboardNodeEdit />
            </Case>
            <Case condition={editNode?.type === "scReadFromClipboard"}>
              <ScReadFromClipboardNodeEdit />
            </Case>
            <Case condition={editNode?.type === "consoleRun"}>
              <ConsoleRunNodeEdit />
            </Case>
            <Case condition={editNode?.type === "thinkFlow"}>
              <ThinkFlowNodeEdit />
            </Case>
            <Case condition={editNode?.type === "agent"}>
              <AgentNodeEdit />
            </Case>
            <Case condition={editNode?.type === "llm"}>
              <LLMNodeEdit />
            </Case>
            <Case condition={editNode?.type === "questionClassification"}>
              <QuestionClassificationNodeEdit />
            </Case>
            <Case condition={editNode?.type === "knowledgeRetrieval"}>
              <KnowledgeRetrievalNodeEdit />
            </Case>
            <Case condition={editNode?.type === "documentExtractor"}>
              <DocumentExtractorNodeEdit />
            </Case>
            <Case condition={editNode?.type === "computerPerformance"}>
              <ComputerPerformanceNodeEdit />
            </Case>
            <Case condition={editNode?.type === "memoryWrite"}>
              <MemoryWriteNodeEdit />
            </Case>
            <Case condition={editNode?.type === "memoryRead"}>
              <MemoryReadNodeEdit />
            </Case>
            <Case condition={editNode?.type === "tts"}>
              <TTSNodeEdit />
            </Case>
            <Case condition={editNode?.type === "asr"}>
              <ASRNodeEdit />
            </Case>
            <Case condition={editNode?.type === "playAudio"}>
              <PlayAudioNodeEdit />
            </Case>
            <Case condition={editNode?.type === "playVideo"}>
              <PlayVideoNodeEdit />
            </Case>
            <Case condition={editNode?.type === "audioTranscode"}>
              <AudioTranscodeNodeEdit />
            </Case>
            <Case condition={editNode?.type === "videoTranscode"}>
              <VideoTranscodeNodeEdit />
            </Case>
            <Case condition={editNode?.type === "imageTranscode"}>
              <ImageTranscodeNodeEdit />
            </Case>
            <Case condition={editNode?.type === "annotation"}>
              <AnnotationNodeEdit />
            </Case>
            <Case condition={editNode?.type === "richText"}>
              <RichTextNodeEdit />
            </Case>
            <Case condition={editNode?.type === "backdrop"}>
              <BackdropNodeEdit />
            </Case>
            <Case condition={editNode?.type === "drawingBoard"}>
              <DrawingBoardNodeEdit />
            </Case>
          </Switch>
        </Form>
      </FlowNodeContext.Provider>
    </Drawer>
  );
};

export default FlowEditDrawer;
