import React from "react";
import {
  IfNode,
  CodeNode,
  IterationNode,
  LoopNode,
  WaitNode,
  TextNode,
  ExpressionNode,
  HttpNode,
  ListVarNode,
  InToJsonNode,
  JsonToOutNode,
  LogNode,
  ScBrowserCheckWebElementNode,
  ScBrowserOpenWebPageNode,
  ScBrowserCloseWebPageNode,
  ScBrowserRefreshWebPageNode,
  ScBrowserClickWebElementNode,
  ScBrowserHoverWebElementNode,
  ScBrowserInputTextNode,
  ScBrowserSelectWebElementNode,
  ScBrowserDragWebElementNode,
  ScBrowserScrollWebElementNode,
  ScBrowserGetWebElementDataNode,
  ScBrowserDownloadFileNode,
  ScBrowserUploadFileNode,
  ScLaunchCloseExeNode,
  ScFindImgNode,
  ScFindColorNode,
  ScFindTextNode,
  ScInputNode,
  ScMouseClickNode,
  ScMouseMoveNode,
  ScScrollNode,
  ScKeyboardClickNode,
  ScScreenshotNode,
  ScWriteToClipboardNode,
  ScReadFromClipboardNode,
  ScreenFlowNode,
  EtlFlowNode,
  StartNode,
  EndNode,
  ThinkFlowNode,
  ComputerPerformanceNode,
  QuestionClassificationNode,
  MemoryWriteNode,
  MemoryReadNode,
  KnowledgeRetrievalNode,
  DocumentExtractorNode,
  AgentNode,
  TTSNode,
  ASRNode,
  ConsoleRunNode,
  PlayAudioNode,
  PlayVideoNode,
  AudioTranscodeNode,
  VideoTranscodeNode,
  ImageTranscodeNode,
  AnnotationNode,
  RichTextNode,
  BackdropNode,
  DrawingBoardNode,
} from "./components";
import styles from "./BlockFlowNode.less";
import { Switch, Case, Default } from "react-if";

interface BlockFlowNodeProps {
  node: LogicFlow.Node;
  i18n: I18nFn;
  flowStyle?: Block.FlowStyle;
  outerPreNodes?: LogicFlow.Node[];
  onUpdateNodePos?: (
    nodeId: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => void;
  onUpdateNode?: (node: LogicFlow.Node) => void;
}

const BlockFlowNode = (props: BlockFlowNodeProps) => {
  const {
    node,
    onUpdateNodePos,
    onUpdateNode,
    i18n,
    flowStyle,
    outerPreNodes,
  } = props;
  const nodeType = node.type.valueOf();
  return (
    <div className={styles.container}>
      <Switch>
        <Case condition={nodeType === "if"}>
          <IfNode
            node={node as LogicFlow.IfNode}
            onUpdateNodePos={onUpdateNodePos}
          />
        </Case>
        <Case condition={nodeType === "code"}>
          <CodeNode node={node} />
        </Case>
        <Case condition={nodeType === "iteration"}>
          <IterationNode
            i18n={i18n}
            node={node as any}
            outerPreNodes={outerPreNodes}
            flowStyle={flowStyle}
            onUpdateNodePos={onUpdateNodePos}
            onUpdateNode={onUpdateNode}
          />
        </Case>
        <Case condition={nodeType === "expression"}>
          <ExpressionNode node={node} />
        </Case>
        <Case condition={nodeType === "loop"}>
          <LoopNode
            i18n={i18n}
            node={node as any}
            outerPreNodes={outerPreNodes}
            flowStyle={flowStyle}
            onUpdateNodePos={onUpdateNodePos}
            onUpdateNode={onUpdateNode}
          />
        </Case>
        <Case condition={nodeType === "wait"}>
          <WaitNode i18n={i18n} node={node} />
        </Case>
        <Case condition={nodeType === "http"}>
          <HttpNode node={node as LogicFlow.HttpNode} />
        </Case>
        <Case condition={nodeType === "scBrowserCheckWebElement"}>
          <ScBrowserCheckWebElementNode
            node={node as LogicFlow.ScBrowserCheckWebElementNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserOpenWebPage"}>
          <ScBrowserOpenWebPageNode
            node={node as LogicFlow.ScBrowserOpenWebPageNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserCloseWebPage"}>
          <ScBrowserCloseWebPageNode
            node={node as LogicFlow.ScBrowserCloseWebPageNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserRefreshWebPage"}>
          <ScBrowserRefreshWebPageNode
            node={node as LogicFlow.ScBrowserRefreshWebPageNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserClickWebElement"}>
          <ScBrowserClickWebElementNode
            node={node as LogicFlow.ScBrowserClickWebElementNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserHoverWebElement"}>
          <ScBrowserHoverWebElementNode
            node={node as LogicFlow.ScBrowserHoverWebElementNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserInputText"}>
          <ScBrowserInputTextNode
            node={node as LogicFlow.ScBrowserInputTextNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserSelectWebElement"}>
          <ScBrowserSelectWebElementNode
            node={node as LogicFlow.ScBrowserSelectWebElementNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserDragWebElement"}>
          <ScBrowserDragWebElementNode
            node={node as LogicFlow.ScBrowserDragWebElementNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserScrollWebElement"}>
          <ScBrowserScrollWebElementNode
            node={node as LogicFlow.ScBrowserScrollWebElementNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserGetWebElementData"}>
          <ScBrowserGetWebElementDataNode
            node={node as LogicFlow.ScBrowserGetWebElementDataNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserDownloadFile"}>
          <ScBrowserDownloadFileNode
            node={node as LogicFlow.ScBrowserDownloadFileNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scBrowserUploadFile"}>
          <ScBrowserUploadFileNode
            node={node as LogicFlow.ScBrowserUploadFileNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scLaunchCloseExe"}>
          <ScLaunchCloseExeNode
            node={node as LogicFlow.ScLaunchCloseExeNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scFindImg"}>
          <ScFindImgNode node={node as LogicFlow.ScFindImgNode} i18n={i18n} />
        </Case>
        <Case condition={nodeType === "scFindColor"}>
          <ScFindColorNode
            node={node as LogicFlow.ScFindColorNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scFindText"}>
          <ScFindTextNode node={node as LogicFlow.ScFindTextNode} i18n={i18n} />
        </Case>
        <Case condition={nodeType === "scInput"}>
          <ScInputNode node={node as LogicFlow.ScInputNode} i18n={i18n} />
        </Case>
        <Case condition={nodeType === "scMouseClick"}>
          <ScMouseClickNode
            node={node as LogicFlow.ScMouseClickNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scMouseMove"}>
          <ScMouseMoveNode
            node={node as LogicFlow.ScMouseMoveNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scScroll"}>
          <ScScrollNode node={node as LogicFlow.ScScrollNode} i18n={i18n} />
        </Case>
        <Case condition={nodeType === "scKeyboardClick"}>
          <ScKeyboardClickNode
            node={node as LogicFlow.ScKeyboardClickNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scScreenshot"}>
          <ScScreenshotNode
            node={node as LogicFlow.ScScreenshotNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scWriteToClipboard"}>
          <ScWriteToClipboardNode
            node={node as LogicFlow.ScWriteToClipboardNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "scReadFromClipboard"}>
          <ScReadFromClipboardNode
            node={node as LogicFlow.ScReadFromClipboardNode}
            i18n={i18n}
          />
        </Case>
        <Case condition={nodeType === "text"}>
          <TextNode node={node} />
        </Case>
        <Case condition={nodeType === "log"}>
          <LogNode node={node} />
        </Case>
        <Case condition={nodeType === "listVar"}>
          <ListVarNode node={node} />
        </Case>
        <Case condition={nodeType === "inToJson"}>
          <InToJsonNode node={node} />
        </Case>
        <Case condition={nodeType === "jsonToOut"}>
          <JsonToOutNode node={node} />
        </Case>
        <Case condition={nodeType === "screenFlow"}>
          <ScreenFlowNode node={node} />
        </Case>
        <Case condition={nodeType === "thinkFlow"}>
          <ThinkFlowNode node={node} />
        </Case>
        <Case condition={nodeType === "etlFlow"}>
          <EtlFlowNode node={node} />
        </Case>
        <Case condition={nodeType === "start"}>
          <StartNode node={node} />
        </Case>
        <Case condition={nodeType === "end"}>
          <EndNode node={node} i18n={i18n} />
        </Case>
        <Case condition={nodeType === "computerPerformance"}>
          <ComputerPerformanceNode
            node={node as LogicFlow.ComputerPerformanceNode}
          />
        </Case>
        <Case condition={nodeType === "questionClassification"}>
          <QuestionClassificationNode
            node={node as LogicFlow.QuestionClassificationNode}
            onUpdateNode={onUpdateNode}
            onUpdateNodePos={onUpdateNodePos}
          />
        </Case>
        <Case condition={nodeType === "memoryWrite"}>
          <MemoryWriteNode node={node as LogicFlow.MemoryWriteNode} />
        </Case>
        <Case condition={nodeType === "memoryRead"}>
          <MemoryReadNode node={node as LogicFlow.MemoryReadNode} />
        </Case>
        <Case condition={nodeType === "knowledgeRetrieval"}>
          <KnowledgeRetrievalNode
            node={node as LogicFlow.KnowledgeRetrievalNode}
          />
        </Case>
        <Case condition={nodeType === "documentExtractor"}>
          <DocumentExtractorNode
            node={node as LogicFlow.DocumentExtractorNode}
          />
        </Case>
        <Case condition={nodeType === "agent"}>
          <AgentNode node={node as LogicFlow.AgentNode} />
        </Case>
        <Case condition={nodeType === "tts"}>
          <TTSNode node={node as LogicFlow.TTSNode} />
        </Case>
        <Case condition={nodeType === "asr"}>
          <ASRNode node={node as LogicFlow.ASRNode} />
        </Case>
        <Case condition={nodeType === "consoleRun"}>
          <ConsoleRunNode node={node as LogicFlow.ConsoleRunNode} />
        </Case>
        <Case condition={nodeType === "playAudio"}>
          <PlayAudioNode node={node as LogicFlow.PlayAudioNode} />
        </Case>
        <Case condition={nodeType === "playVideo"}>
          <PlayVideoNode node={node as LogicFlow.PlayVideoNode} />
        </Case>
        <Case condition={nodeType === "audioTranscode"}>
          <AudioTranscodeNode node={node as LogicFlow.AudioTranscodeNode} />
        </Case>
        <Case condition={nodeType === "videoTranscode"}>
          <VideoTranscodeNode node={node as LogicFlow.VideoTranscodeNode} />
        </Case>
        <Case condition={nodeType === "imageTranscode"}>
          <ImageTranscodeNode node={node as LogicFlow.ImageTranscodeNode} />
        </Case>
        <Case condition={nodeType === "annotation"}>
          <AnnotationNode
            node={node as LogicFlow.AnnotationNode}
            i18n={i18n}
            onUpdateNode={onUpdateNode}
          />
        </Case>
        <Case condition={nodeType === "richText"}>
          <RichTextNode
            node={node as LogicFlow.RichTextNode}
            i18n={i18n}
            onUpdateNode={onUpdateNode}
          />
        </Case>
        <Case condition={nodeType === "backdrop"}>
          <BackdropNode node={node as LogicFlow.BackdropNode} />
        </Case>
        <Case condition={nodeType === "drawingBoard"}>
          <DrawingBoardNode
            node={node as LogicFlow.DrawingBoardNode}
            i18n={i18n}
            onUpdateNode={onUpdateNode}
          />
        </Case>
        <Default>
          <div className={styles.defaultNode}>{node.type}</div>
        </Default>
      </Switch>
    </div>
  );
};

export default BlockFlowNode;
