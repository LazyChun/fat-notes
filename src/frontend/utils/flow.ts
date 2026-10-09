/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:43:14
 * @Last Modified by: zhangchun
 * @Last Modified time: 2026-09-15 23:38:44
 */
import { isEmpty, cloneDeep } from "lodash";
import { basic } from "utils";
import { IconType } from "enums";
import codeUtils from "./code";
import { resolveDefaultCode } from "../locales/code/defaultCode";

const VAR_PARAM_FLAG = "$[varRef]&";

const _normKey = (v: unknown) => String(v ?? "").trim();

const _paramKey = (p: LogicFlow.OutParam) => {
  return _normKey(p.name) || _normKey(p.fieldKey);
};

const getComputerPerformanceMetricOutKeys = (
  metrics: LogicFlow.ComputerMetric[],
) => {
  const used = new Map<string, number>();
  return (metrics || [])
    .map((m) => _normKey(m?.metricId))
    .filter(Boolean)
    .map((base) => {
      const n = (used.get(base) || 0) + 1;
      used.set(base, n);
      return n === 1 ? base : `${base}_${n}`;
    });
};

const syncComputerPerformanceOutParams = (
  node: Pick<LogicFlow.ComputerPerformanceNode, "metrics" | "outParams">,
): LogicFlow.OutParams => {
  const prev = (node.outParams || []).map((p) => {
    if (p.path && p.path.length > 0) return p;
    return { ...p, path: [p.id] };
  });

  const metricKeys = getComputerPerformanceMetricOutKeys(node.metrics || []);
  const requiredChildKeys = new Set(["startTime", "endTime", ...metricKeys]);

  const prevRoots = prev.filter((p) => !p.parentId);
  const prevChildren = prev.filter((p) => p.parentId);

  const prevOutputRoot =
    prevRoots.find((p) => _paramKey(p) === "output") || undefined;
  const outputId = prevOutputRoot?.id || basic.uuid();
  const outputRoot: LogicFlow.OutParam = {
    id: outputId,
    name: "output",
    fieldKey: "output",
    dataType: "object",
    path: [outputId],
    ...(prevOutputRoot || {}),
  };

  const findChild = (k: string) =>
    prevChildren.find((p) => p.parentId === outputId && _paramKey(p) === k);

  const metricChildren: LogicFlow.OutParam[] = metricKeys.map((k) => {
    const existed = findChild(k);
    const cid = existed?.id || basic.uuid();
    return {
      id: cid,
      parentId: outputId,
      name: k,
      fieldKey: k,
      dataType: "arrObject",
      path: [outputId, cid],
      ...(existed || {}),
    };
  });

  const ensureNumberChild = (k: string) => {
    const existed = findChild(k);
    const cid = existed?.id || basic.uuid();
    const param: LogicFlow.OutParam = {
      id: cid,
      parentId: outputId,
      name: k,
      fieldKey: k,
      dataType: "number",
      path: [outputId, cid],
      ...(existed || {}),
    };
    return param;
  };

  const startTimeChild = ensureNumberChild("startTime");
  const endTimeChild = ensureNumberChild("endTime");

  const prevTimeUsedRoot =
    prevRoots.find((p) => _paramKey(p) === "time_used(ms)") || undefined;
  const timeUsedId = prevTimeUsedRoot?.id || basic.uuid();
  const timeUsedRoot: LogicFlow.OutParam = {
    id: timeUsedId,
    name: "time_used(ms)",
    fieldKey: "time_used(ms)",
    dataType: "number",
    path: [timeUsedId],
    ...(prevTimeUsedRoot || {}),
  };

  const keepChildren = prevChildren.filter((p) => {
    if (p.parentId !== outputId) return true;
    const k = _paramKey(p);
    if (requiredChildKeys.has(k)) return false;
    return _normKey(p.dataType) !== "arrObject";
  });

  const keepRoots = prevRoots.filter((p) => {
    if (p.id === outputId) return false;
    if (p.id === timeUsedId) return false;
    return true;
  });

  return [
    outputRoot,
    ...metricChildren,
    startTimeChild,
    endTimeChild,
    ...keepChildren,
    timeUsedRoot,
    ...keepRoots,
  ];
};

const SYS_FLOW_TYPES: Block.FlowTypeItem[] = [
  {
    id: "start",
    type: "start",
    name: "block.flow.node.start.defaultName",
    iconUrl: "",
    color: "#1677ff",
    category: "none",
    theme: "start",
    iconType: IconType.RUN,
    defaultDescription: "block.flow.type.start.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "end",
    type: "end",
    name: "block.flow.node.end.defaultName",
    iconUrl: "",
    color: "#1677ff",
    category: "none",
    theme: "dark",
    iconType: IconType.STOP,
    defaultDescription: "block.flow.type.end.default.description",
    width: 360,
    height: 100,
  },

  {
    id: "code",
    type: "code",
    name: "block.flow.node.code.defaultName",
    iconUrl: "",
    color: "#1677ff",
    category: "logic",
    theme: "dark",
    iconType: IconType.CODE,
    defaultDescription: "block.flow.type.code.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "if",
    type: "if",
    name: "block.flow.node.if.defaultName",
    iconUrl: "",
    category: "logic",
    color: "#1677ff",
    theme: "dark",
    iconType: IconType.GIT_MERGE,
    defaultDescription: "block.flow.type.start.default.description",
    width: 360,
    height: 120,
  },
  {
    id: "loop",
    type: "loop",
    name: "block.flow.node.loop.defaultName",
    iconUrl: "",
    category: "logic",
    color: "#1677ff",
    theme: "dark",
    iconType: IconType.SYNC,
    defaultDescription: "block.flow.type.loop.default.description",
    width: 500,
    height: 300,
  },
  {
    id: "expression",
    type: "expression",
    name: "block.flow.node.expression.defaultName",
    iconUrl: "",
    category: "logic",
    color: "#1677ff",
    theme: "dark",
    iconType: IconType.SYMBOL_OPERATOR,
    defaultDescription: "block.flow.type.expression.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "iteration",
    type: "iteration",
    name: "block.flow.node.iteration.defaultName",
    iconUrl: "",
    category: "logic",
    color: "#1677ff",
    theme: "dark",
    iconType: IconType.REFRESH,
    defaultDescription: "block.flow.type.iteration.default.description",
    width: 500,
    height: 300,
  },
  {
    id: "listVar",
    type: "listVar",
    name: "block.flow.node.listVar.defaultName",
    iconUrl: "",
    category: "logic",
    color: "#1677ff",
    theme: "dark",
    iconType: IconType.LIST_UNORDERED,
    defaultDescription: "block.flow.type.listVar.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "endLoop",
    type: "endLoop",
    name: "block.flow.node.endLoop.defaultName",
    iconUrl: "",
    color: "#1677ff",
    category: "logic",
    theme: "dark",
    iconType: IconType.CIRCLE_SLASH,
    defaultDescription: "block.flow.type.endLoop.default.description",
    width: 120,
    height: 100,
  },
  // 工作流ETL
  {
    id: "etlFlow",
    type: "etlFlow",
    name: "block.flow.node.etlFlow.defaultName",
    iconUrl: "",
    category: "flow",
    color: "green",
    theme: "light",
    iconType: IconType.FLOW_ETL,
    defaultDescription: "block.flow.type.start.default.description",
    width: 360,
    height: 100,
  },
  // 工作流
  {
    id: "screenFlow",
    type: "screenFlow",
    name: "block.flow.node.screenFlow.defaultName",
    iconUrl: "",
    category: "flow",
    color: "green",
    theme: "light",
    iconType: IconType.FLOW_SCREEN,
    defaultDescription: "block.flow.type.start.default.description",
    width: 360,
    height: 100,
  },
  // 思维工作流
  {
    id: "thinkFlow",
    type: "thinkFlow",
    name: "block.flow.node.thinkFlow.defaultName",
    iconUrl: "",
    category: "flow",
    color: "green",
    theme: "light",
    iconType: IconType.FLOW_THINK,
    defaultDescription: "block.flow.type.start.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "in",
    type: "in",
    name: "block.flow.node.in.defaultName",
    iconUrl: "",
    category: "inAndOut",
    color: "#5C62FF",
    theme: "dark",
    iconType: IconType.SIGN_IN,
    defaultDescription: "block.flow.type.in.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "out",
    type: "out",
    name: "block.flow.node.out.defaultName",
    iconUrl: "",
    category: "inAndOut",
    color: "#5C62FF",
    theme: "dark",
    iconType: IconType.SIGN_OUT,
    defaultDescription: "block.flow.type.out.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "http",
    type: "http",
    name: "block.flow.node.http.defaultName",
    iconUrl: "",
    category: "spider",
    color: "blue",
    theme: "dark",
    iconType: IconType.GLOBE,
    defaultDescription: "block.flow.type.http.default.description",
    width: 360,
    height: 100,
  },

  {
    id: "scFindImg",
    type: "scFindImg",
    name: "block.flow.node.scFindImg.defaultName",
    iconUrl: "",
    category: "screen",
    color: "#08979C",
    theme: "dark",
    iconType: IconType.EYE,
    defaultDescription: "block.flow.type.scFindImg.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scFindColor",
    type: "scFindColor",
    name: "block.flow.node.scFindColor.defaultName",
    iconUrl: "",
    category: "screen",
    color: "#08979C",
    theme: "dark",
    iconType: IconType.COLOR,
    defaultDescription: "block.flow.type.scFindColor.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scFindText",
    type: "scFindText",
    name: "block.flow.node.scFindText.defaultName",
    iconUrl: "",
    category: "screen",
    color: "#08979C",
    theme: "dark",
    iconType: IconType.SEARCH,
    defaultDescription: "block.flow.type.scFindText.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scMouseClick",
    type: "scMouseClick",
    name: "block.flow.node.scMouseClick.defaultName",
    iconUrl: "",
    category: "mouse",
    color: "#9254DE",
    theme: "dark",
    iconType: IconType.RECORD,
    defaultDescription: "block.flow.type.scMouseClick.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scMouseMove",
    type: "scMouseMove",
    name: "block.flow.node.scMouseMove.defaultName",
    iconUrl: "",
    category: "mouse",
    color: "#9254DE",
    theme: "dark",
    iconType: IconType.MOVE,
    defaultDescription: "block.flow.type.scMouseMove.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scScroll",
    type: "scScroll",
    name: "block.flow.node.scScroll.defaultName",
    iconUrl: "",
    category: "mouse",
    color: "#9254DE",
    theme: "dark",
    iconType: IconType.ARROW_BOTH,
    defaultDescription: "block.flow.type.scScroll.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "scKeyboardClick",
    type: "scKeyboardClick",
    name: "block.flow.node.scKeyboardClick.defaultName",
    iconUrl: "",
    category: "keyboard",
    color: "#FA8C16",
    theme: "dark",
    iconType: IconType.RECORD_KEYS,
    defaultDescription: "block.flow.type.scKeyboardClick.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scInput",
    type: "scInput",
    name: "block.flow.node.scInput.defaultName",
    iconUrl: "",
    category: "screen",
    color: "#08979C",
    theme: "dark",
    iconType: IconType.EDIT,
    defaultDescription: "block.flow.type.scInput.default.description",
    width: 360,
    height: 100,
  },

  {
    id: "scScreenshot",
    type: "scScreenshot",
    name: "block.flow.node.scScreenshot.defaultName",
    iconUrl: "",
    category: "screen",
    color: "#08979C",
    iconType: IconType.DEVICE_CAMERA,
    theme: "dark",
    defaultDescription: "block.flow.type.scScreenshot.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scLaunchCloseExe",
    type: "scLaunchCloseExe",
    name: "block.flow.node.scLaunchCloseExe.defaultName",
    iconUrl: "",
    category: "system",
    color: "#595959",
    theme: "dark",
    iconType: IconType.ROCKET,
    defaultDescription: "block.flow.type.scLaunchCloseExe.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scOpenFile",
    type: "scOpenFile",
    name: "block.flow.node.scOpenFile.defaultName",
    iconUrl: "",
    category: "system",
    color: "#595959",
    theme: "dark",
    iconType: IconType.FOLDER_OPEN,
    defaultDescription: "block.flow.type.scOpenFile.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scComputer",
    type: "scComputer",
    name: "block.flow.node.scComputer.defaultName",
    iconUrl: "",
    category: "system",
    color: "#595959",
    theme: "dark",
    iconType: IconType.VM,
    defaultDescription: "block.flow.type.scComputer.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "computerPerformance",
    type: "computerPerformance",
    name: "block.flow.node.computerPerformance.defaultName",
    iconUrl: "",
    category: "system",
    color: "#595959",
    theme: "dark",
    iconType: IconType.PULSE,
    defaultDescription:
      "block.flow.type.computerPerformance.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "consoleRun",
    type: "consoleRun",
    name: "block.flow.node.consoleRun.defaultName",
    iconUrl: "",
    category: "system",
    color: "#595959",
    theme: "dark",
    iconType: IconType.TERMINAL,
    defaultDescription: "block.flow.type.consoleRun.default.description",
    width: 360,
    height: 124,
  },

  {
    id: "playAudio",
    type: "playAudio",
    name: "block.flow.node.playAudio.defaultName",
    iconUrl: "",
    category: "media",
    color: "#722ED1",
    theme: "dark",
    iconType: IconType.AUDIO,
    defaultDescription: "block.flow.type.playAudio.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "playVideo",
    type: "playVideo",
    name: "block.flow.node.playVideo.defaultName",
    iconUrl: "",
    category: "media",
    color: "#722ED1",
    theme: "dark",
    iconType: IconType.DEVICE_CAMERA_VIDEO,
    defaultDescription: "block.flow.type.playVideo.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "audioTranscode",
    type: "audioTranscode",
    name: "block.flow.node.audioTranscode.defaultName",
    iconUrl: "",
    category: "media",
    color: "#722ED1",
    theme: "dark",
    iconType: IconType.REPLACE,
    defaultDescription: "block.flow.type.audioTranscode.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "videoTranscode",
    type: "videoTranscode",
    name: "block.flow.node.videoTranscode.defaultName",
    iconUrl: "",
    category: "media",
    color: "#722ED1",
    theme: "dark",
    iconType: IconType.REPLACE_ALL,
    defaultDescription: "block.flow.type.videoTranscode.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "imageTranscode",
    type: "imageTranscode",
    name: "block.flow.node.imageTranscode.defaultName",
    iconUrl: "",
    category: "media",
    color: "#722ED1",
    theme: "dark",
    iconType: IconType.FILE_MEDIA,
    defaultDescription: "block.flow.type.imageTranscode.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "llm",
    type: "llm",
    name: "block.flow.node.llm.defaultName",
    iconUrl: "",
    category: "think",
    color: "#EB2F96",
    theme: "dark",
    iconType: IconType.AI,
    defaultDescription: "block.flow.type.llm.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "tts",
    type: "tts",
    name: "block.flow.node.tts.defaultName",
    iconUrl: "",
    category: "think",
    color: "#EB2F96",
    theme: "dark",
    iconType: IconType.MEGAPHONE,
    defaultDescription: "block.flow.type.tts.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "asr",
    type: "asr",
    name: "block.flow.node.asr.defaultName",
    iconUrl: "",
    category: "think",
    color: "#EB2F96",
    theme: "dark",
    iconType: IconType.UNMUTE,
    defaultDescription: "block.flow.type.asr.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "agent",
    type: "agent",
    name: "block.flow.node.agent.defaultName",
    iconUrl: "",
    category: "think",
    color: "#EB2F96",
    theme: "dark",
    iconType: IconType.HUBOT,
    defaultDescription: "block.flow.type.agent.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "knowledgeRetrieval",
    type: "knowledgeRetrieval",
    name: "block.flow.node.knowledgeRetrieval.defaultName",
    iconUrl: "",
    category: "think",
    color: "#EB2F96",
    theme: "dark",
    iconType: IconType.LIBRARY,
    defaultDescription:
      "block.flow.type.knowledgeRetrieval.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "questionClassification",
    type: "questionClassification",
    name: "block.flow.node.questionClassification.defaultName",
    iconUrl: "",
    category: "think",
    color: "#EB2F96",
    theme: "dark",
    iconType: IconType.QUESTION,
    defaultDescription:
      "block.flow.type.questionClassification.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "documentExtractor",
    type: "documentExtractor",
    name: "block.flow.node.documentExtractor.defaultName",
    iconUrl: "",
    category: "think",
    color: "#EB2F96",
    theme: "dark",
    iconType: IconType.FILES,
    defaultDescription: "block.flow.type.documentExtractor.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "memoryWrite",
    type: "memoryWrite",
    name: "block.flow.node.memoryWrite.defaultName",
    iconUrl: "",
    category: "think",
    color: "#EB2F96",
    theme: "dark",
    iconType: IconType.SAVE,
    defaultDescription: "block.flow.type.memoryWrite.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "memoryRead",
    type: "memoryRead",
    name: "block.flow.node.memoryRead.defaultName",
    iconUrl: "",
    category: "think",
    color: "#EB2F96",
    theme: "dark",
    iconType: IconType.HISTORY,
    defaultDescription: "block.flow.type.memoryRead.default.description",
    width: 360,
    height: 124,
  },
  {
    id: "scWriteToClipboard",
    type: "scWriteToClipboard",
    name: "block.flow.node.scWriteToClipboard.defaultName",
    iconUrl: "",
    category: "clipboard",
    color: "#389E0D",
    theme: "dark",
    iconType: IconType.COPY,
    defaultDescription:
      "block.flow.type.scWriteToClipboard.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scReadFromClipboard",
    type: "scReadFromClipboard",
    name: "block.flow.node.scReadFromClipboard.defaultName",
    iconUrl: "",
    category: "clipboard",
    color: "#389E0D",
    theme: "dark",
    iconType: IconType.CLIPPY,
    defaultDescription:
      "block.flow.type.scReadFromClipboard.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserOpenWebPage",
    type: "scBrowserOpenWebPage",
    name: "block.flow.node.scBrowserOpenWebPage.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.BROWSER,
    defaultDescription:
      "block.flow.type.scBrowserOpenWebPage.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserCloseWebPage",
    type: "scBrowserCloseWebPage",
    name: "block.flow.node.scBrowserCloseWebPage.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.S_CLOSE,
    defaultDescription:
      "block.flow.type.scBrowserCloseWebPage.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserRefreshWebPage",
    type: "scBrowserRefreshWebPage",
    name: "block.flow.node.scBrowserRefreshWebPage.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.RESTART,
    defaultDescription:
      "block.flow.type.scBrowserRefreshWebPage.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserCheckWebElement",
    type: "scBrowserCheckWebElement",
    name: "block.flow.node.scBrowserCheckWebElement.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.PASS,
    defaultDescription:
      "block.flow.type.scBrowserCheckWebElement.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserClickWebElement",
    type: "scBrowserClickWebElement",
    name: "block.flow.node.scBrowserClickWebElement.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.RECORD,
    defaultDescription:
      "block.flow.type.scBrowserClickWebElement.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserHoverWebElement",
    type: "scBrowserHoverWebElement",
    name: "block.flow.node.scBrowserHoverWebElement.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.PREVIEW,
    defaultDescription:
      "block.flow.type.scBrowserHoverWebElement.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserInputText",
    type: "scBrowserInputText",
    name: "block.flow.node.scBrowserInputText.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.EDIT,
    defaultDescription:
      "block.flow.type.scBrowserInputText.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserSelectWebElement",
    type: "scBrowserSelectWebElement",
    name: "block.flow.node.scBrowserSelectWebElement.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.LIST_SELECTION,
    defaultDescription:
      "block.flow.type.scBrowserSelectWebElement.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserDragWebElement",
    type: "scBrowserDragWebElement",
    name: "block.flow.node.scBrowserDragWebElement.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.GRIPPER,
    defaultDescription:
      "block.flow.type.scBrowserDragWebElement.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserScrollWebElement",
    type: "scBrowserScrollWebElement",
    name: "block.flow.node.scBrowserScrollWebElement.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.ARROW_BOTH,
    defaultDescription:
      "block.flow.type.scBrowserScrollWebElement.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserGetWebElementData",
    type: "scBrowserGetWebElementData",
    name: "block.flow.node.scBrowserGetWebElementData.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.JSON,
    defaultDescription:
      "block.flow.type.scBrowserGetWebElementData.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserDownloadFile",
    type: "scBrowserDownloadFile",
    name: "block.flow.node.scBrowserDownloadFile.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.DESKTOP_DOWNLOAD,
    defaultDescription:
      "block.flow.type.scBrowserDownloadFile.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "scBrowserUploadFile",
    type: "scBrowserUploadFile",
    name: "block.flow.node.scBrowserUploadFile.defaultName",
    iconUrl: "",
    category: "browser",
    color: "#1677FF",
    theme: "dark",
    iconType: IconType.CLOUD_UPLOAD,
    defaultDescription:
      "block.flow.type.scBrowserUploadFile.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "dsAdd",
    type: "dsAdd",
    name: "block.flow.node.dsAdd.defaultName",
    iconUrl: "",
    category: "data",
    color: "#FF811A",
    theme: "light",
    iconType: IconType.DIFF_ADD,
    defaultDescription: "block.flow.type.dsAdd.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "dsDelete",
    type: "dsDelete",
    name: "block.flow.node.dsDelete.defaultName",
    iconUrl: "",
    category: "data",
    color: "#FF811A",
    theme: "light",
    iconType: IconType.REMOVE,
    defaultDescription: "block.flow.type.dsDelete.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "dsUpdate",
    type: "dsUpdate",
    name: "block.flow.node.dsUpdate.defaultName",
    iconUrl: "",
    category: "data",
    color: "#FF811A",
    theme: "light",
    iconType: IconType.EDIT,
    defaultDescription: "block.flow.type.dsUpdate.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "dsQuery",
    type: "dsQuery",
    name: "block.flow.node.dsQuery.defaultName",
    iconUrl: "",
    category: "data",
    color: "#FF811A",
    theme: "light",
    iconType: IconType.DATABASE,
    defaultDescription: "block.flow.type.dsQuery.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "annotation",
    type: "annotation",
    name: "block.flow.node.annotation.defaultName",
    iconUrl: "",
    category: "static",
    color: "#00B2B2",
    theme: "light",
    iconType: IconType.COMMENT,
    defaultDescription: "block.flow.type.annotation.default.description",
    width: 360,
    height: 160,
  },
  {
    id: "richText",
    type: "richText",
    name: "block.flow.node.richText.defaultName",
    iconUrl: "",
    category: "static",
    color: "#00B2B2",
    theme: "light",
    iconType: IconType.FLOW_RICH_TEXT,
    defaultDescription: "block.flow.type.richText.default.description",
    width: 480,
    height: 240,
  },
  {
    id: "backdrop",
    type: "backdrop",
    name: "block.flow.node.backdrop.defaultName",
    iconUrl: "",
    category: "static",
    color: "#00B2B2",
    theme: "light",
    iconType: IconType.LAYOUT,
    defaultDescription: "block.flow.type.backdrop.default.description",
    width: 720,
    height: 480,
  },
  {
    id: "drawingBoard",
    type: "drawingBoard",
    name: "block.flow.node.drawingBoard.defaultName",
    iconUrl: "",
    category: "static",
    color: "#00B2B2",
    theme: "light",
    iconType: IconType.PAINTCAN,
    defaultDescription: "block.flow.type.drawingBoard.default.description",
    width: 480,
    height: 360,
  },
  {
    id: "variableGroups",
    type: "variableGroups",
    name: "block.flow.node.variableGroups.defaultName",
    iconUrl: "",
    category: "basic",
    color: "#00B2B2",
    theme: "light",
    iconType: IconType.SYMBOL_VARIABLE,
    defaultDescription: "block.flow.type.variableGroups.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "text",
    type: "text",
    name: "block.flow.node.text.defaultName",
    iconUrl: "",
    category: "basic",
    color: "#00B2B2",
    theme: "light",
    iconType: IconType.SYMBOL_STRING,
    defaultDescription: "block.flow.type.start.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "log",
    type: "log",
    name: "block.flow.node.log.defaultName",
    iconUrl: "",
    category: "basic",
    color: "#00B2B2",
    theme: "light",
    iconType: IconType.OUTPUT,
    defaultDescription: "block.flow.type.start.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "wait",
    type: "wait",
    name: "block.flow.node.wait.defaultName",
    iconUrl: "",
    category: "basic",
    color: "#00B2B2",
    theme: "light",
    iconType: IconType.WATCH,
    defaultDescription: "block.flow.type.start.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "inToJson",
    type: "inToJson",
    name: "block.flow.node.inToJson.defaultName",
    iconUrl: "",
    category: "basic",
    color: "#1677ff",
    theme: "dark",
    iconType: IconType.JSON,
    defaultDescription: "block.flow.type.jsonToOut.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "jsonToOut",
    type: "jsonToOut",
    name: "block.flow.node.jsonToOut.defaultName",
    iconUrl: "",
    category: "basic",
    color: "#1677ff",
    theme: "dark",
    iconType: IconType.EXPORT,
    defaultDescription: "block.flow.type.jsonToOut.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "msgSend",
    type: "msgSend",
    name: "block.flow.node.msgSend.defaultName",
    iconUrl: "",
    category: "msg",
    color: "yellow",
    theme: "light",
    iconType: IconType.MAIL,
    defaultDescription: "block.flow.type.start.default.description",
    width: 360,
    height: 100,
  },
  {
    id: "msgReceive",
    type: "msgReceive",
    name: "block.flow.node.msgReceive.defaultName",
    iconUrl: "",
    category: "msg",
    color: "yellow",
    theme: "light",
    iconType: IconType.MAIL_READ,
    defaultDescription: "block.flow.type.start.default.description",
    width: 360,
    height: 100,
  },
];

const FLOW_VAR_DATATYPES: LogicFlow.FlowVarDataType[] = [
  { type: "string", name: "String", shortName: "str" },
  { type: "number", name: "Number", shortName: "num" },
  { type: "boolean", name: "Boolean", shortName: "bool" },
  { type: "time", name: "Time", shortName: "🕗︎" },
  { type: "object", name: "Object", shortName: "obj" },
  { type: "arrString", name: "String", shortName: "[str]" },
  { type: "arrNumber", name: "Number", shortName: "[num]" },
  { type: "arrBoolean", name: "Boolean", shortName: "[bool]" },
  { type: "arrTime", name: "Time", shortName: "[🕗︎]" },
  { type: "arrObject", name: "Object", shortName: "[{}]" },
  { type: "fileDefault", name: "File", shortName: "file" },
  { type: "fileImg", name: "Image", shortName: "img" },
  { type: "fileVideo", name: "Video", shortName: "vid" },
  { type: "fileAudio", name: "Audio", shortName: "au" },
  { type: "fileTxt", name: "Txt", shortName: "txt" },
  { type: "fileJson", name: "Json", shortName: "json" },
  { type: "fileExcel", name: "Excel", shortName: "exc" },
  { type: "fileCode", name: "Code", shortName: "code" },
  { type: "fileXml", name: "Xml", shortName: "xml" },
  { type: "fileZip", name: "Zip", shortName: "zip" },
  { type: "arrFileDefault", name: "File", shortName: "[file]" },
  { type: "arrFileImg", name: "Image", shortName: "[img]" },
  { type: "arrFileVideo", name: "Video", shortName: "[vid]" },
  { type: "arrFileAudio", name: "Audio", shortName: "[au]" },
  { type: "arrFileTxt", name: "Txt", shortName: "[txt]" },
  { type: "arrFileJson", name: "Json", shortName: "[json]" },
  { type: "arrFileExcel", name: "Excel", shortName: "[exc]" },
  { type: "arrFileCode", name: "Code", shortName: "[code]" },
  { type: "arrFileXml", name: "Xml", shortName: "[xml]" },
  { type: "arrFileZip", name: "Zip", shortName: "[zip]" },
];

// 判断节点是否能删除
const isDeletableNode = (node: LogicFlow.Node) => {
  // 开始语结束点禁止删除
  if (["start", "end"].includes(node.type)) {
    return false;
  }
  return true;
};

// 获取节点类型
const getSysNodeTypes = (omitTypes?: string[]) => {
  return SYS_FLOW_TYPES.filter((item) => !omitTypes?.includes(item.id));
};

// 根据类型获取节点类型
const getSysNodeTypeByTYpe = (type: string) => {
  return getSysNodeTypes()?.find((item) => item.id === type);
};

// 获取新节点的位置
const getNewNodePos = (
  mouseClickPos: UI.Position,
  type: string,
  triggerDot?: LogicFlow.Dot,
  triggerNode?: LogicFlow.Node,
) => {
  let dotPosition = triggerDot?.position;
  const nodeType = getSysNodeTypeByTYpe(type);
  const newPos: LogicFlow.Pos = {
    x: 0,
    y: 0,
    w: nodeType?.width || 360,
    h: nodeType?.height || 86,
  };

  // 获取新的flow节点的位置
  const { w, h } = newPos;
  const GAP = 50;
  const GAP_X = 80;
  if (triggerNode) {
    // 如果有父节点，但没有找到触发点（可能是数据问题），则根据鼠标位置推断方向
    if (!dotPosition) {
      const { x: pX, y: pY } = triggerNode.pos;
      const dx = mouseClickPos.x - Number(pX);
      const dy = mouseClickPos.y - Number(pY);
      // 水平偏移大于垂直偏移，认为是左右方向
      if (Math.abs(dx) > Math.abs(dy)) {
        dotPosition = dx > 0 ? "right" : "left";
      } else {
        dotPosition = dy > 0 ? "bottom" : "top";
      }
    }

    const { x: pX, y: pY, w: pW = 360, h: pH = 86 } = triggerNode.pos;
    switch (dotPosition) {
      case "top":
        newPos.x = Number(pX);
        newPos.y = Number(pY) - Number(pH) / 2 - GAP - h / 2;
        break;
      case "bottom":
        newPos.x = Number(pX);
        newPos.y = Number(pY) + Number(pH) / 2 + GAP + h / 2;
        break;
      case "left":
        newPos.x = Number(pX) - Number(pW) / 2 - GAP_X - w / 2;
        newPos.y = Number(pY);
        break;
      case "right":
        newPos.x = Number(pX) + Number(pW) / 2 + GAP_X + w / 2;
        newPos.y = Number(pY);
        break;
      default:
        newPos.x = Number(pX);
        newPos.y = Number(pY) + Number(pH) / 2 + GAP + h / 2;
    }
  } else {
    const { x, y } = mouseClickPos;
    newPos.x = x;
    newPos.y = y;
  }

  return newPos;
};

// 获取新节点值
const getNewNode = (
  i18nText: (text: string) => string,
  type: string,
  name: string,
  flow: LogicFlow.Flow,
  mousePos: UI.Position,
  nodeId?: string,
  dotId?: string,
  extra?: any,
): [LogicFlow.Node, LogicFlow.Line | undefined] => {
  const nodes = flow.nodes;
  const triggerNode = nodes.find((n) => n.id === nodeId);
  const triggerDot = triggerNode?.dots.find((d) => d.id === dotId);
  let pos = getNewNodePos(mousePos, type, triggerDot, triggerNode);

  // 避免节点重合
  const OVERLAP_THRESHOLD = 10;
  const OFFSET_STEP = 20;
  let offsetCount = 0;

  while (offsetCount < 20) {
    const isOverlapping = nodes.some(
      (n) =>
        Math.abs(Number(n.pos.x) - Number(pos.x)) < OVERLAP_THRESHOLD &&
        Math.abs(Number(n.pos.y) - Number(pos.y)) < OVERLAP_THRESHOLD,
    );

    if (!isOverlapping) {
      break;
    }

    pos = {
      ...pos,
      x: Number(pos.x) + OFFSET_STEP,
      y: Number(pos.y) + OFFSET_STEP,
    };
    offsetCount++;
  }

  const nodeType = getSysNodeTypeByTYpe(type);

  const newNode: LogicFlow.Node = {
    id: basic.uuid(),
    name: name,
    type: type,
    pos: pos,
    dotsDirection: "leftToRight",
    description: i18nText(nodeType.defaultDescription),
    dots: [
      { id: basic.uuid(), position: "left" },
      { id: basic.uuid(), position: "right" },
      { id: basic.uuid(), position: "top" },
      { id: basic.uuid(), position: "bottom" },
    ],
    errorHandling: {
      timeLimit: 60,
      retryTimes: 0,
      exceptionHandling: "break",
    },
    inParams: [],
    outParams: [],
  };
  // 给不同类型的节点初始化赋值
  initDefaultNodeConf(newNode, flow, i18nText, extra);
  const toDot =
    getToDotByDirection(newNode, newNode.dotsDirection || "leftToRight") ||
    newNode.dots?.[0];
  const newLine =
    triggerNode && triggerDot && toDot
      ? {
          id: basic.uuid(),
          fromNodeId: triggerNode.id,
          fromDotId: triggerDot.id,
          toNodeId: newNode.id,
          toDotId: toDot.id,
        }
      : getNewLine(triggerNode, newNode);
  return [newNode, newLine];
};

const initDefaultNodeConf = (
  newNode: LogicFlow.Node,
  flow: LogicFlow.Flow,
  i18nText: (text: string) => string,
  extra?: any,
) => {
  if (newNode.type === "http") {
    const tNode = newNode as LogicFlow.HttpNode;
    tNode.reqType = "post";
    tNode.reqBodyType = "none";
    tNode.reqTimeLimit = 60;
    tNode.retryCount = 3;
    tNode.enableErrorIgnore = false;
    tNode.enableAuth = false;
    tNode.authType = "bearerToken";
    tNode.authAddTo = "header";
    tNode.errorOutJson = JSON.stringify(
      {
        data: {},
        code: 200,
        message: "",
      },
      null,
      2,
    );
    const dataId = basic.uuid();
    const codeId = basic.uuid();
    const msgId = basic.uuid();
    const respId = basic.uuid();
    tNode.outParams = [
      {
        id: respId,
        name: "output",
        dataType: "object",
        path: [respId],
        fieldKey: "output",
      },
      {
        id: dataId,
        parentId: respId,
        name: "data",
        dataType: "object",
        fieldKey: "data",
        path: [respId, dataId],
      },
      {
        id: codeId,
        parentId: respId,
        name: "statusCode",
        dataType: "number",
        fieldKey: "statusCode",
        path: [respId, dataId],
      },
      {
        id: msgId,
        parentId: respId,
        name: "headers",
        dataType: "object",
        fieldKey: "headers",
        path: [respId, msgId],
      },
    ];
  } else if (newNode.type === "if") {
    const tNode = newNode as LogicFlow.IfNode;
    const ifConditionId = basic.uuid();
    tNode.conditions = [
      {
        id: ifConditionId,
        logicOperation: "and",
        items: [
          {
            id: basic.uuid(),
            operation: "equal",
          },
        ],
      },
    ];
    tNode.dots = tNode.dots
      .map((d) => {
        if (d.position === "right") {
          return { ...d, refId: ifConditionId, refType: "ifCondition" };
        }
        return d;
      })
      .concat({
        id: basic.uuid(),
        position: "right",
        refId: "else",
        refType: "ifCondition",
      });
  } else if (newNode.type === "code") {
    const tNode = newNode as LogicFlow.CodeNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.codeType = "javascript";
    tNode.code = resolveDefaultCode("javascript", i18nText);
    tNode.outParams = codeUtils.parseCodeOutParams(tNode.code, tNode.codeType);
  } else if (newNode.type === "text") {
    const tNode = newNode as LogicFlow.TextNode;
    tNode.arrJoin = ",";
    tNode.textSplit = "";
    tNode.outputToJson = false;
    const inId = basic.uuid();
    tNode.inParams = [{ id: inId, name: "input", dataType: "string" }];
    tNode.text = "{{input}}";
    const textId = basic.uuid();
    tNode.outParams = [
      {
        id: textId,
        name: "output",
        dataType: "string",
        fieldKey: "",
        path: [textId],
      },
    ];
  } else if (newNode.type === "in") {
    const tNode = newNode as LogicFlow.InNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "input", dataType: "string", required: true },
    ];
  } else if (newNode.type === "out") {
    const tNode = newNode as LogicFlow.OutNode;
    tNode.contentType = "text";
    tNode.displayMode = "none";
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
  } else if (newNode.type === "log") {
    const tNode = newNode as LogicFlow.LogNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.logContent = "$LOG_TIME :日志1";
    tNode.name = newNode.name || "log1";
    const pId = basic.uuid();
    tNode.outParams = [
      {
        id: pId,
        name: "output",
        dataType: "string",
        fieldKey: "",
        path: [pId],
      },
    ];
  } else if (newNode.type === "wait") {
    const tNode = newNode as LogicFlow.WaitNode;
    tNode.waitType = "fixed";
    tNode.time = 3;
    tNode.randomTimeRange = [0, 30];
    tNode.timeUnit = "s";
  } else if (newNode.type === "scBrowserCheckWebElement") {
    const tNode = newNode as LogicFlow.ScBrowserCheckWebElementNode;
    tNode.selector = "";
    tNode.action = "check";
    tNode.modifiers = [];
    tNode.delayAfterAction = 0;
  } else if (newNode.type === "scBrowserClickWebElement") {
    const tNode = newNode as LogicFlow.ScBrowserClickWebElementNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "selector", dataType: "string" },
    ];
    tNode.selector = "";
    tNode.action = "click";
    tNode.modifiers = [];
    tNode.duration = 0;
    tNode.clickCount = 1;
    tNode.interval = 0;
    tNode.delayAfterAction = 0;
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scBrowserHoverWebElement") {
    const tNode = newNode as LogicFlow.ScBrowserHoverWebElementNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "selector", dataType: "string" },
    ];
    tNode.selector = "";
    tNode.action = "hover";
    tNode.modifiers = [];
    tNode.duration = 0;
    tNode.delayAfterAction = 0;
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scBrowserInputText") {
    const tNode = newNode as LogicFlow.ScBrowserInputTextNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "selector", dataType: "string" },
      { id: basic.uuid(), name: "text", dataType: "string" },
    ];
    tNode.selector = "";
    tNode.text = "";
    tNode.modifiers = [];
    tNode.delayAfterAction = 0;
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scBrowserSelectWebElement") {
    const tNode = newNode as LogicFlow.ScBrowserSelectWebElementNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "selector", dataType: "string" },
      { id: basic.uuid(), name: "selectType", dataType: "string" },
      { id: basic.uuid(), name: "value", dataType: "string" },
    ];
    tNode.selector = "";
    tNode.selectType = "value";
    tNode.value = "";
    tNode.modifiers = [];
    tNode.delayAfterAction = 0;
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scBrowserDragWebElement") {
    const tNode = newNode as LogicFlow.ScBrowserDragWebElementNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "selector", dataType: "string" },
      { id: basic.uuid(), name: "targetSelector", dataType: "string" },
    ];
    tNode.selector = "";
    tNode.targetSelector = "";
    tNode.action = "drag";
    tNode.modifiers = [];
    tNode.duration = 0;
    tNode.delayAfterAction = 0;
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scBrowserScrollWebElement") {
    const tNode = newNode as LogicFlow.ScBrowserScrollWebElementNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "selector", dataType: "string" },
    ];
    tNode.selector = "";
    tNode.actionType = "mouseScroll";
    tNode.orientation = "vertical";
    tNode.direction = "down";
    tNode.modifiers = [];
    tNode.duration = 0;
    tNode.delayAfterAction = 0;
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scBrowserGetWebElementData") {
    const tNode = newNode as LogicFlow.ScBrowserGetWebElementDataNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "selector", dataType: "string" },
    ];
    tNode.selector = "";
    tNode.dataType = "text";
    tNode.delayAfterAction = 0;
    const outId = basic.uuid();
    tNode.outParams = [
      {
        id: outId,
        path: [outId],
        dataType: "string",
        name: "data",
      },
    ];
  } else if (newNode.type === "scWriteToClipboard") {
    const tNode = newNode as LogicFlow.ScWriteToClipboardNode;
    tNode.writeType = "text";
    tNode.text = "";
    tNode.filePath = "";
    tNode.inParams = [
      { id: basic.uuid(), name: "text", dataType: "string" },
      { id: basic.uuid(), name: "filePath", dataType: "string" },
    ];
  } else if (newNode.type === "scReadFromClipboard") {
    const tNode = newNode as LogicFlow.ScReadFromClipboardNode;
    tNode.readType = "text";
    const contentId = basic.uuid();
    const filesId = basic.uuid();
    tNode.outParams = [
      {
        id: contentId,
        path: [contentId],
        dataType: "string",
        name: "content",
      },
      {
        id: filesId,
        path: [filesId],
        dataType: "arrString",
        name: "files",
      },
    ];
  } else if (newNode.type === "consoleRun") {
    const tNode = newNode as LogicFlow.ConsoleRunNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.command = "";
    const exitCodeId = basic.uuid();
    const stdoutId = basic.uuid();
    const stderrId = basic.uuid();
    tNode.outParams = [
      {
        id: exitCodeId,
        path: [exitCodeId],
        dataType: "number",
        name: "exitCode",
        fieldKey: "exitCode",
      },
      {
        id: stdoutId,
        path: [stdoutId],
        dataType: "string",
        name: "stdout",
        fieldKey: "stdout",
      },
      {
        id: stderrId,
        path: [stderrId],
        dataType: "string",
        name: "stderr",
        fieldKey: "stderr",
      },
    ];
  } else if (newNode.type === "playAudio") {
    const tNode = newNode as LogicFlow.PlayAudioNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.audioPath = "";
    tNode.volume = 50;
    tNode.playSpeed = 1;
    tNode.loopCount = 1;
    const timeUsedId = basic.uuid();
    const audioPathId = basic.uuid();
    tNode.outParams = [
      {
        id: audioPathId,
        path: [audioPathId],
        dataType: "string",
        name: "audioPath",
        fieldKey: "audioPath",
      },

      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "timeUsedMs",
        fieldKey: "timeUsedMs",
      },
    ];
  } else if (newNode.type === "playVideo") {
    const tNode = newNode as LogicFlow.PlayVideoNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.videoPath = "";
    tNode.screenType = "window";
    tNode.volume = 50;
    tNode.playSpeed = 1;
    tNode.hideHeader = false;
    tNode.autoClose = true;
    tNode.isMute = false;
    tNode.windowOpacity = 100;
    tNode.loopCount = 1;

    const timeUsedId = basic.uuid();
    const videoPathId = basic.uuid();
    tNode.outParams = [
      {
        id: videoPathId,
        path: [videoPathId],
        dataType: "string",
        name: "videoPath",
        fieldKey: "videoPath",
      },
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "timeUsedMs",
        fieldKey: "timeUsedMs",
      },
    ];
  } else if (newNode.type === "audioTranscode") {
    const tNode = newNode as LogicFlow.AudioTranscodeNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.audioPath = "";
    tNode.outputAudioPath = "";
    tNode.outputAudioFormat = "mp3";
    tNode.volume = undefined;
    tNode.delayAfterAction = 0;

    const outputAudioPathId = basic.uuid();
    const outputAudioFormatId = basic.uuid();
    const volumeId = basic.uuid();
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: outputAudioPathId,
        path: [outputAudioPathId],
        dataType: "string",
        name: "outputAudioPath",
        fieldKey: "outputAudioPath",
      },
      {
        id: outputAudioFormatId,
        path: [outputAudioFormatId],
        dataType: "string",
        name: "outputAudioFormat",
        fieldKey: "outputAudioFormat",
      },
      {
        id: volumeId,
        path: [volumeId],
        dataType: "number",
        name: "volume",
        fieldKey: "volume",
      },
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "timeUsedMs",
        fieldKey: "timeUsedMs",
      },
    ];
  } else if (newNode.type === "videoTranscode") {
    const tNode = newNode as LogicFlow.VideoTranscodeNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.videoPath = "";
    tNode.outputVideoPath = "";
    tNode.outputVideoFormat = "mp4";
    tNode.volume = undefined;
    tNode.frameRate = undefined;
    tNode.delayAfterAction = 0;

    const outputVideoPathId = basic.uuid();
    const outputVideoFormatId = basic.uuid();
    const volumeId = basic.uuid();
    const frameRateId = basic.uuid();
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: outputVideoPathId,
        path: [outputVideoPathId],
        dataType: "string",
        name: "outputVideoPath",
        fieldKey: "outputVideoPath",
      },
      {
        id: outputVideoFormatId,
        path: [outputVideoFormatId],
        dataType: "string",
        name: "outputVideoFormat",
        fieldKey: "outputVideoFormat",
      },
      {
        id: volumeId,
        path: [volumeId],
        dataType: "number",
        name: "volume",
        fieldKey: "volume",
      },
      {
        id: frameRateId,
        path: [frameRateId],
        dataType: "number",
        name: "frameRate",
        fieldKey: "frameRate",
      },
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "timeUsedMs",
        fieldKey: "timeUsedMs",
      },
    ];
  } else if (newNode.type === "imageTranscode") {
    const tNode = newNode as LogicFlow.ImageTranscodeNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.imagePath = "";
    tNode.outputImagePath = "";
    tNode.outputImageFormat = "jpg";
    tNode.qualityOrCompression = undefined;
    tNode.width = undefined;
    tNode.height = undefined;
    tNode.resizeMode = "cover";
    tNode.background = "#ffffff";
    tNode.colorMode = "rgb";
    tNode.optimize = false;
    tNode.delayAfterAction = 0;

    const outputImagePathId = basic.uuid();
    const outputImageFormatId = basic.uuid();
    const qualityId = basic.uuid();
    const widthId = basic.uuid();
    const heightId = basic.uuid();
    const resizeModeId = basic.uuid();
    const backgroundId = basic.uuid();
    const colorModeId = basic.uuid();
    const optimizeId = basic.uuid();
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: outputImagePathId,
        path: [outputImagePathId],
        dataType: "string",
        name: "outputImagePath",
        fieldKey: "outputImagePath",
      },
      {
        id: outputImageFormatId,
        path: [outputImageFormatId],
        dataType: "string",
        name: "outputImageFormat",
        fieldKey: "outputImageFormat",
      },
      {
        id: qualityId,
        path: [qualityId],
        dataType: "number",
        name: "qualityOrCompression",
        fieldKey: "qualityOrCompression",
      },
      {
        id: widthId,
        path: [widthId],
        dataType: "number",
        name: "width",
        fieldKey: "width",
      },
      {
        id: heightId,
        path: [heightId],
        dataType: "number",
        name: "height",
        fieldKey: "height",
      },
      {
        id: resizeModeId,
        path: [resizeModeId],
        dataType: "string",
        name: "resizeMode",
        fieldKey: "resizeMode",
      },
      {
        id: backgroundId,
        path: [backgroundId],
        dataType: "string",
        name: "background",
        fieldKey: "background",
      },
      {
        id: colorModeId,
        path: [colorModeId],
        dataType: "string",
        name: "colorMode",
        fieldKey: "colorMode",
      },
      {
        id: optimizeId,
        path: [optimizeId],
        dataType: "boolean",
        name: "optimize",
        fieldKey: "optimize",
      },
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "timeUsedMs",
        fieldKey: "timeUsedMs",
      },
    ];
  } else if (newNode.type === "agent") {
    const tNode = newNode as LogicFlow.AgentNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.agentId = "";
    tNode.modelId = "";
    tNode.contextText = "";
    tNode.instruction = "";
    tNode.queryText = "";
    tNode.skills = [];
    tNode.maxIterations = 10;
    tNode.delayAfterAction = 0;

    const contentId = basic.uuid();
    const rawId = basic.uuid();
    const usageId = basic.uuid();
    const modelId = basic.uuid();
    const iterationsId = basic.uuid();
    const stepsId = basic.uuid();
    tNode.outParams = [
      {
        id: contentId,
        path: [contentId],
        dataType: "string",
        name: "content",
        fieldKey: "content",
      },
      {
        id: rawId,
        path: [rawId],
        dataType: "object",
        name: "raw",
        fieldKey: "raw",
      },
      {
        id: usageId,
        path: [usageId],
        dataType: "object",
        name: "usage",
        fieldKey: "usage",
      },
      {
        id: modelId,
        path: [modelId],
        dataType: "string",
        name: "model",
        fieldKey: "model",
      },
      {
        id: iterationsId,
        path: [iterationsId],
        dataType: "number",
        name: "iterations",
        fieldKey: "iterations",
      },
      {
        id: stepsId,
        path: [stepsId],
        dataType: "arrObject",
        name: "steps",
        fieldKey: "steps",
      },
    ];
  } else if (newNode.type === "llm") {
    const tNode = newNode as LogicFlow.LLMNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.modelId = "";
    tNode.contextText = "";
    tNode.sysPrompt = "";
    tNode.userPrompt = "";
    tNode.imgVars = [];
    tNode.delayAfterAction = 0;
    const contentId = basic.uuid();
    const rawId = basic.uuid();
    const usageId = basic.uuid();
    const modelId = basic.uuid();
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: contentId,
        path: [contentId],
        dataType: "string",
        name: "content",
        fieldKey: "content",
      },
      {
        id: rawId,
        path: [rawId],
        dataType: "object",
        name: "raw",
        fieldKey: "raw",
      },
      {
        id: usageId,
        path: [usageId],
        dataType: "object",
        name: "usage",
        fieldKey: "usage",
      },
      {
        id: modelId,
        path: [modelId],
        dataType: "string",
        name: "model",
        fieldKey: "model",
      },
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "timeUsedMs",
        fieldKey: "timeUsedMs",
      },
    ];
  } else if (newNode.type === "tts") {
    const tNode = newNode as LogicFlow.TTSNode;
    tNode.inParams = [{ id: basic.uuid(), name: "text", dataType: "string" }];
    tNode.ttsId = "";
    tNode.text = "";
    tNode.params = {};
    tNode.autoPlay = true;
    tNode.delayAfterAction = 0;

    const successId = basic.uuid();
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: successId,
        path: [successId],
        dataType: "boolean",
        name: "success",
        fieldKey: "success",
      },
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "timeUsedMs",
        fieldKey: "timeUsedMs",
      },
    ];
  } else if (newNode.type === "asr") {
    const tNode = newNode as LogicFlow.ASRNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "audioOSSPath", dataType: "string" },
    ];
    tNode.asrId = "";
    tNode.audioOSSPath = "";
    tNode.params = {};
    tNode.delayAfterAction = 0;

    const successId = basic.uuid();
    const rawId = basic.uuid();
    const asrIdId = basic.uuid();
    const taskIdId = basic.uuid();
    const audioFilePathId = basic.uuid();
    const textId = basic.uuid();
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: successId,
        path: [successId],
        dataType: "boolean",
        name: "success",
        fieldKey: "success",
      },
      {
        id: rawId,
        path: [rawId],
        dataType: "object",
        name: "raw",
        fieldKey: "raw",
      },
      {
        id: asrIdId,
        path: [asrIdId],
        dataType: "string",
        name: "asrId",
        fieldKey: "asrId",
      },
      {
        id: taskIdId,
        path: [taskIdId],
        dataType: "string",
        name: "taskId",
        fieldKey: "taskId",
      },
      {
        id: audioFilePathId,
        path: [audioFilePathId],
        dataType: "string",
        name: "audioFilePath",
        fieldKey: "audioFilePath",
      },
      {
        id: textId,
        path: [textId],
        dataType: "string",
        name: "text",
        fieldKey: "text",
      },
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "timeUsedMs",
        fieldKey: "timeUsedMs",
      },
    ];
  } else if (newNode.type === "knowledgeRetrieval") {
    const tNode = newNode as LogicFlow.KnowledgeRetrievalNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.knowledgeBaseIds = [];
    tNode.queryText = "";
    tNode.delayAfterAction = 0;

    const passagesId = basic.uuid();
    const contentId = basic.uuid();
    const rawId = basic.uuid();
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: passagesId,
        path: [passagesId],
        dataType: "arrObject",
        name: "passages",
        fieldKey: "passages",
      },
      {
        id: contentId,
        path: [contentId],
        dataType: "string",
        name: "content",
        fieldKey: "content",
      },
      {
        id: rawId,
        path: [rawId],
        dataType: "object",
        name: "raw",
        fieldKey: "raw",
      },
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
        fieldKey: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "questionClassification") {
    const tNode = newNode as LogicFlow.QuestionClassificationNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "questionText", dataType: "string" },
    ];
    tNode.modelId = "";
    tNode.questionText = "";
    tNode.instruction = "";
    tNode.delayAfterAction = 0;

    const defaultNameTpl = i18nText(
      "block.flow.node.config.questionClassification.condition.defaultName",
    );
    tNode.conditions = [
      {
        id: basic.uuid(),
        name: defaultNameTpl.replace("{index}", "1"),
        conditionText: "",
      },
    ];

    const refType = "questionClassificationCondition";
    const existingDots = tNode.dots || [];
    const mappedCondIds = new Set<string>();
    existingDots.forEach((d) => {
      if (d.position === "right" && d.refType === refType && d.refId) {
        mappedCondIds.add(String(d.refId));
      }
    });
    const missingConditions = (tNode.conditions || []).filter(
      (c) => !mappedCondIds.has(c.id),
    );
    const nextDots = existingDots.map((d) => ({ ...d }));
    missingConditions.forEach((c) => {
      const freeIdx = nextDots.findIndex(
        (d) => d.position === "right" && !d.refId && !d.refType,
      );
      if (freeIdx >= 0) {
        nextDots[freeIdx] = { ...nextDots[freeIdx], refId: c.id, refType };
      } else {
        nextDots.push({
          id: basic.uuid(),
          position: "right",
          refId: c.id,
          refType,
        });
      }
    });
    tNode.dots = nextDots;

    const hitId = basic.uuid();
    const hitIdId = basic.uuid();
    const hitNameId = basic.uuid();
    const confidenceId = basic.uuid();
    const reasonId = basic.uuid();
    const matchesId = basic.uuid();
    const rawId = basic.uuid();
    const timeUsedMsId = basic.uuid();
    tNode.outParams = [
      {
        id: hitId,
        path: [hitId],
        dataType: "boolean",
        name: "hit",
        fieldKey: "hit",
      },
      {
        id: hitIdId,
        path: [hitIdId],
        dataType: "string",
        name: "hitId",
        fieldKey: "hitId",
      },
      {
        id: hitNameId,
        path: [hitNameId],
        dataType: "string",
        name: "hitName",
        fieldKey: "hitName",
      },
      {
        id: confidenceId,
        path: [confidenceId],
        dataType: "number",
        name: "confidence",
        fieldKey: "confidence",
      },
      {
        id: reasonId,
        path: [reasonId],
        dataType: "string",
        name: "reason",
        fieldKey: "reason",
      },
      {
        id: matchesId,
        path: [matchesId],
        dataType: "object",
        name: "matches",
        fieldKey: "matches",
      },
      {
        id: rawId,
        path: [rawId],
        dataType: "object",
        name: "raw",
        fieldKey: "raw",
      },
      {
        id: timeUsedMsId,
        path: [timeUsedMsId],
        dataType: "number",
        name: "timeUsedMs",
        fieldKey: "timeUsedMs",
      },
    ];
  } else if (newNode.type === "inToJson") {
    const tNode = newNode as LogicFlow.InToJson;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    const pId = basic.uuid();
    tNode.outParams = [
      {
        id: pId,
        name: "output",
        dataType: "string",
        fieldKey: "",
        path: [pId],
      },
    ];
  } else if (newNode.type === "jsonToOut") {
    const tNode = newNode as LogicFlow.JsonToOut;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    const pId = basic.uuid();
    tNode.outParams = [
      {
        id: pId,
        name: "output",
        dataType: "object",
        fieldKey: "",
        path: [pId],
      },
    ];
  } else if (newNode.type === "variableGroups") {
    const tNode = newNode as LogicFlow.VarGroupsNode;
    const firstInParamId = basic.uuid();
    tNode.inParams = [
      { id: firstInParamId, name: "input", dataType: "string" },
    ];
    tNode.aggregationType = "firstNotNullValue";
    tNode.groups = [
      { id: basic.uuid(), name: "Group1", inParamIds: [firstInParamId] },
    ];
  } else if (newNode.type === "msgSend") {
    const tNode = newNode as LogicFlow.MsgSendNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.msgType = "code";
    tNode.msgSendTrigger = "varsChange";
    tNode.msgCode = basic.uuid(6);
    const outContentId = basic.uuid();
    const outSendNodeId = basic.uuid();
    tNode.outParams = [
      {
        id: outContentId,
        path: [outContentId],
        fieldKey: "msgConent",
        name: "Message",
        dataType: "string",
      },
      {
        id: outSendNodeId,
        path: [outSendNodeId],
        fieldKey: "sendNodeId",
        name: "NodeId",
        dataType: "string",
      },
    ];
  } else if (newNode.type === "msgReceive") {
    const tNode = newNode as LogicFlow.MsgReceiveNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    const outContentId = basic.uuid();
    const outSendNodeId = basic.uuid();
    const outReceiveNodeId = basic.uuid();
    tNode.outParams = [
      {
        id: outContentId,
        path: [outContentId],
        fieldKey: "msgConent",
        name: "Message",
        dataType: "string",
      },
      {
        id: outSendNodeId,
        path: [outSendNodeId],
        fieldKey: "sendNodeId",
        name: "SendNodeId",
        dataType: "string",
      },
      {
        id: outReceiveNodeId,
        path: [outReceiveNodeId],
        fieldKey: "receiveNodeId",
        name: "ReceiveNodeId",
        dataType: "string",
      },
    ];
  } else if (newNode.type === "loop") {
    const tNode = newNode as LogicFlow.LoopNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.loopTimesType = "custom";
    tNode.loopTimes = 3;
    tNode.customLoopItems = [];
    tNode.cron = "*/1 * * * * *";
    tNode.cronType = "interval";
    tNode.loopInterval = 1;
    tNode.loopIntervalUnit = "s";
    tNode.breakConditionsLogicOperation = "and";
    tNode.continueConditionsLogicOperation = "and";
    tNode.breakConditions = [];
    tNode.continueConditions = [];
    tNode.flow = {
      id: basic.uuid(),
      parentId: flow.id,
      nodes: [
        {
          id: basic.uuid(),
          type: "start",
          pos: { x: 20, y: 20, w: 120, h: 86 },
          name: i18nText("block.flow.node.interation.parallel.startNode"),
          dotsDirection: "leftToRight",
          dots: [{ id: basic.uuid(), position: "right" }],
          inParams: [],
          outParams: [],
          description: i18nText("block.flow.type.start.default.description"),
        },
      ],
      lines: [],
      mode: "inherit",
      orient: "inherit",
      zoomType: "inherit",
      zoom: 100,
      version: flow.version,
    };
  } else if (newNode.type === "dsAdd") {
    const tNode = newNode as LogicFlow.DsAddNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.conditionsLogicOperation = "and";
    tNode.conditions = [];
    tNode.colsUpdate = [];
    const listId = basic.uuid();
    const countId = basic.uuid();
    tNode.outParams = [
      {
        id: listId,
        path: [listId],
        dataType: "arrObject",
        name: "outputList",
      },
      {
        id: countId,
        path: [countId],
        dataType: "number",
        name: "rowNum",
      },
    ];
  } else if (newNode.type === "dsDelete") {
    const tNode = newNode as LogicFlow.DsRemoveNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.conditionsLogicOperation = "and";
    tNode.conditions = [];
    const listId = basic.uuid();
    const countId = basic.uuid();
    tNode.outParams = [
      {
        id: listId,
        path: [listId],
        dataType: "arrObject",
        name: "outputList",
      },
      {
        id: countId,
        path: [countId],
        dataType: "number",
        name: "count",
      },
    ];
  } else if (newNode.type === "dsUpdate") {
    const tNode = newNode as LogicFlow.DsUpdateNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.conditionsLogicOperation = "and";
    tNode.conditions = [];
    tNode.colsUpdate = [];
    const listId = basic.uuid();
    const countId = basic.uuid();
    tNode.outParams = [
      {
        id: listId,
        path: [listId],
        dataType: "arrObject",
        name: "outputList",
      },
      {
        id: countId,
        path: [countId],
        dataType: "number",
        name: "count",
      },
    ];
  } else if (newNode.type === "dsQuery") {
    const tNode = newNode as LogicFlow.DsQueryNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.conditionsLogicOperation = "and";
    tNode.conditions = [];
    tNode.limit = 100;
    tNode.sorts = [];
    tNode.queryCols = [];
    const listId = basic.uuid();
    const countId = basic.uuid();
    tNode.outParams = [
      {
        id: listId,
        path: [listId],
        dataType: "arrObject",
        name: "outputList",
      },
      {
        id: countId,
        path: [countId],
        dataType: "number",
        name: "count",
      },
    ];
  } else if (newNode.type === "expression") {
    const tNode = newNode as LogicFlow.ExpressionNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "number" }];
    tNode.equations = [{ id: basic.uuid(), name: "Equation1" }];
    const eVarId = basic.uuid();
    tNode.expressionVars = [
      {
        id: eVarId,
        dataType: "number",
        indexName: "a",
        name: "expression1",
        valueType: "var",
      },
    ];
    const oParamId = basic.uuid();
    tNode.outParams = [
      {
        id: oParamId,
        path: [oParamId],
        dataType: "number",
        name: "a",
        varRef: {
          paramId: eVarId,
          varType: "expression",
        },
      },
    ];
  } else if (newNode.type === "iteration") {
    const tNode = newNode as LogicFlow.IterationNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "input", dataType: "arrString" },
    ];
    tNode.breakConditionsLogicOperation = "and";
    tNode.continueConditionsLogicOperation = "and";
    tNode.breakConditions = [];
    tNode.continueConditions = [];
    tNode.parallelMax = 10;
    tNode.parallelMode = false;
    tNode.outputFlat = true;
    tNode.flow = {
      id: basic.uuid(),
      parentId: flow.id,
      nodes: [
        {
          id: basic.uuid(),
          type: "start",
          pos: { x: 20, y: 20, w: 120, h: 86 },
          name: i18nText("block.flow.node.interation.parallel.startNode"),
          dotsDirection: "leftToRight",
          dots: [{ id: basic.uuid(), position: "right" }],
          inParams: [],
          outParams: [],
          description: i18nText("block.flow.type.start.default.description"),
        },
      ],
      lines: [],
      mode: "inherit",
      orient: "inherit",
      zoomType: "inherit",
      zoom: 100,
      version: flow.version,
    };
  } else if (newNode.type === "listVar") {
    const tNode = newNode as LogicFlow.ListVarNode;
    tNode.indexNEnable = false;
    tNode.indexN = 1;
    tNode.topNEnable = false;
    tNode.topN = 10;
    tNode.sortable = false;
    tNode.sort = [];
    tNode.conditions = [];
    tNode.conditionsLogicOperation = "and";
    const listOId = basic.uuid();
    const firstOId = basic.uuid();
    const lastOId = basic.uuid();
    tNode.inParams = [
      { id: basic.uuid(), name: "input", dataType: "arrString" },
    ];
    tNode.outParams = [
      {
        id: listOId,
        path: [listOId],
        dataType: "arrString",
        name: "result",
      },
      {
        id: firstOId,
        path: [firstOId],
        dataType: "string",
        name: "first_record",
      },
      {
        id: lastOId,
        path: [lastOId],
        dataType: "string",
        name: "last_record",
      },
    ];
  } else if (newNode.type === "screenFlow" || newNode.type === "etlFlow") {
    const tNode = newNode as LogicFlow.FlowNode;
    if (extra && extra.flow) {
      tNode.flow = extra.flow;
      tNode.boardId = extra.flowMeta?.boardId || "";
      tNode.blockId = extra.flowMeta?.blockId || "";
      tNode.name = extra.flowMeta?.name || tNode.name;
      tNode.description = extra.flowMeta?.description || tNode.description;

      const subFlow = extra.flow as LogicFlow.Flow;
      const startNode = subFlow.nodes.find((n) => n.type === "start");
      if (startNode && !isEmpty(startNode.inParams)) {
        tNode.inParams = cloneDeep(startNode.inParams).map((p) => {
          const newId = basic.uuid();
          return {
            ...p,
            id: newId,
          };
        });
      }

      const endNode = subFlow.nodes.find((n) => n.type === "end");
      if (endNode && !isEmpty(endNode.inParams)) {
        tNode.outParams = cloneDeep(endNode.inParams).map((p) => {
          const newId = basic.uuid();
          return {
            ...p,
            id: newId,
            path: [p.name || newId],
          };
        });
      }
    }
  } else if (newNode.type === "scLaunchCloseExe") {
    const tNode = newNode as LogicFlow.ScLaunchCloseExeNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.runType = "start";
    tNode.exePath = "";
    tNode.args = [];
    tNode.delayAfterAction = 0;
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scOpenFile") {
    const tNode = newNode as LogicFlow.ScOpenFileNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.filePath = "";
    tNode.openType = "default";
    tNode.customOpenType = "";
    tNode.delayAfterAction = 0;
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scComputer") {
    const tNode = newNode as LogicFlow.ScComputerNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.computerAction = "shutdown";
    tNode.delayAfterAction = 0;
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "computerPerformance") {
    const tNode = newNode as LogicFlow.ComputerPerformanceNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.relativeTime = 1;
    tNode.relativeTimeUnit = "s";
    const metricId = basic.uuid();
    tNode.metrics = [
      {
        id: metricId,
        metricId: "cpuUsage",
        aggregate: "last",
        filterLogic: "and",
        filters: [],
      },
    ];
    tNode.groups = [];
    tNode.outParams = syncComputerPerformanceOutParams({
      metrics: tNode.metrics,
      outParams: [],
    });
  } else if (newNode.type === "scBrowserCloseWebPage") {
    const tNode = newNode as LogicFlow.ScBrowserCloseWebPageNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.closeType = "all";
    tNode.browser = "all";
    tNode.customCloseType = "autoMatch";
    tNode.isExactMatch = false;
    tNode.matchValue = "";
    tNode.delayAfterAction = 0;
    const urlsId = basic.uuid();
    tNode.outParams = [
      {
        id: urlsId,
        path: [urlsId],
        dataType: "arrString",
        name: "closed_urls",
      },
    ];
  } else if (newNode.type === "scBrowserRefreshWebPage") {
    const tNode = newNode as LogicFlow.ScBrowserRefreshWebPageNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.refreshType = "default";
    tNode.customRefreshType = undefined;
    tNode.browser = "default";
    tNode.matchType = undefined;
    tNode.isExactMatch = false;
    tNode.matchValue = undefined;
    tNode.delayAfterAction = 0;
    const urlsId = basic.uuid();
    tNode.outParams = [
      {
        id: urlsId,
        path: [urlsId],
        dataType: "arrString",
        name: "refresh_urls",
      },
    ];
  } else if (newNode.type === "scBrowserDownloadFile") {
    const tNode = newNode as LogicFlow.ScBrowserDownloadFileNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "downloadType", dataType: "string" },
      { id: basic.uuid(), name: "triggerSelector", dataType: "string" },
      { id: basic.uuid(), name: "fileUrl", dataType: "string" },
      { id: basic.uuid(), name: "downloadPath", dataType: "string" },
      { id: basic.uuid(), name: "fileName", dataType: "string" },
    ];
    tNode.downloadType = "trigger";
    tNode.triggerSelector = "";
    tNode.fileUrl = "";
    tNode.downloadPath = "";
    tNode.fileName = "";
    tNode.delayAfterAction = 0;
    const filePathId = basic.uuid();
    const fileNameId = basic.uuid();
    const downloadPathId = basic.uuid();
    tNode.outParams = [
      {
        id: filePathId,
        path: [filePathId],
        dataType: "string",
        name: "filePath",
      },
      {
        id: fileNameId,
        path: [fileNameId],
        dataType: "string",
        name: "fileName",
      },
      {
        id: downloadPathId,
        path: [downloadPathId],
        dataType: "string",
        name: "downloadPath",
      },
    ];
  } else if (newNode.type === "scBrowserUploadFile") {
    const tNode = newNode as LogicFlow.ScBrowserUploadFileNode;
    tNode.inParams = [
      { id: basic.uuid(), name: "uploadType", dataType: "string" },
      { id: basic.uuid(), name: "triggerSelector", dataType: "string" },
      { id: basic.uuid(), name: "fileUrl", dataType: "string" },
      { id: basic.uuid(), name: "requestType", dataType: "string" },
      { id: basic.uuid(), name: "uploadPath", dataType: "string" },
    ];
    tNode.uploadType = "trigger";
    tNode.triggerSelector = "";
    tNode.fileUrl = "";
    tNode.requestType = "POST";
    tNode.uploadParams = [];
    tNode.uploadPath = "";
    tNode.delayAfterAction = 0;
    const okId = basic.uuid();
    const uploadTypeId = basic.uuid();
    const filePathId = basic.uuid();
    const fileNameId = basic.uuid();
    const statusCodeId = basic.uuid();
    const respTextId = basic.uuid();
    tNode.outParams = [
      { id: okId, path: [okId], dataType: "boolean", name: "ok" },
      {
        id: uploadTypeId,
        path: [uploadTypeId],
        dataType: "string",
        name: "uploadType",
      },
      {
        id: filePathId,
        path: [filePathId],
        dataType: "string",
        name: "filePath",
      },
      {
        id: fileNameId,
        path: [fileNameId],
        dataType: "string",
        name: "fileName",
      },
      {
        id: statusCodeId,
        path: [statusCodeId],
        dataType: "number",
        name: "statusCode",
      },
      {
        id: respTextId,
        path: [respTextId],
        dataType: "string",
        name: "respText",
      },
    ];
  } else if (newNode.type === "scBrowserOpenWebPage") {
    const tNode = newNode as LogicFlow.ScBrowserOpenWebPageNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.url = "";
    tNode.delayAfterAction = 0;
    const urlId = basic.uuid();
    const pageTitleId = basic.uuid();
    tNode.outParams = [
      {
        id: urlId,
        path: [urlId],
        dataType: "string",
        name: "url",
      },
      {
        id: pageTitleId,
        path: [pageTitleId],
        dataType: "string",
        name: "web_page_title",
      },
    ];
  } else if (newNode.type === "scMouseClick") {
    const tNode = newNode as LogicFlow.ScMouseClickNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "number" }];
    tNode.button = "left";
    tNode.clickType = "click";
    tNode.modifiers = [];
    tNode.posType = "current";
    tNode.x = "0";
    tNode.y = "0";
    //点击操作使用的时间
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scMouseMove") {
    const tNode = newNode as LogicFlow.ScMouseMoveNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "number" }];
    tNode.moveType = "instant";
    tNode.x = "0";
    tNode.y = "0";
    tNode.duration = 500;
    tNode.addOffset = false;
    tNode.xOffset = "0";
    tNode.yOffset = "0";
    tNode.delayAfterAction = 0;
    //点击操作使用的时间
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scScroll") {
    const tNode = newNode as LogicFlow.ScScrollNode;
    tNode.scrollType = "instant";
    tNode.duration = 200;
    tNode.orientation = "vertical";
    tNode.direction = "down";
    tNode.amount = 100;
    tNode.delayAfterAction = 0;
    //点击操作使用的时间
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scKeyboardClick") {
    const tNode = newNode as LogicFlow.ScKeyboardClickNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.key = "";
    tNode.action = "click";
    tNode.modifiers = [];
    tNode.duration = 0;
    tNode.repeatCount = 1;
    tNode.delayAfterAction = 0;
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scFindImg") {
    const tNode = newNode as LogicFlow.ScFindImgNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.region = { x: 0, y: 0, w: 1920, h: 1080 };
    tNode.similarity = 0.6;
    tNode.findType = "repeat";
    tNode.repeatCount = 1;
    tNode.interval = 200;
    tNode.timeout = 60;
    tNode.mouseAction = "none";
    tNode.mousePosInRegion = "center";
    tNode.offsetX = 0;
    tNode.offsetY = 0;
    const imgCenterX = basic.uuid();
    const imgCenterY = basic.uuid();
    //找图使用的时间
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
      {
        id: imgCenterX,
        path: [imgCenterX],
        dataType: "number",
        name: "img_center_x",
      },
      {
        id: imgCenterY,
        path: [imgCenterY],
        dataType: "number",
        name: "img_center_y",
      },
    ];
  } else if (newNode.type === "scFindColor") {
    const tNode = newNode as LogicFlow.ScFindColorNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.color = "#FF0000";
    tNode.similarity = 0.9;
    tNode.region = { x: 0, y: 0, w: 1920, h: 1080 };
    tNode.direction = "leftTopToRightBottom";
    tNode.multiColors = "";
    tNode.findType = "repeat";
    tNode.repeatCount = 1;
    tNode.interval = 200;
    tNode.timeout = 60;
    const colorX = basic.uuid();
    const colorY = basic.uuid();
    //找颜色使用的时间
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
      {
        id: colorX,
        path: [colorX],
        dataType: "number",
        name: "color_x",
      },
      {
        id: colorY,
        path: [colorY],
        dataType: "number",
        name: "color_y",
      },
    ];
  } else if (newNode.type === "scFindText") {
    const tNode = newNode as LogicFlow.ScFindTextNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.text = "";
    tNode.region = { x: 0, y: 0, w: 1920, h: 1080 };
    tNode.lang = "cn";
    tNode.similarity = 0.9;
    tNode.findType = "repeat";
    tNode.repeatCount = 1;
    tNode.interval = 200;
    tNode.timeout = 60;
    tNode.mouseAction = "move";
    tNode.mousePosInRegion = "center";
    const timeUsedId = basic.uuid();
    const textCenterXId = basic.uuid();
    const textCenterYId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
      {
        id: textCenterXId,
        path: [textCenterXId],
        dataType: "number",
        name: "text_center_x",
      },
      {
        id: textCenterYId,
        path: [textCenterYId],
        dataType: "number",
        name: "text_center_y",
      },
    ];
  } else if (newNode.type === "scInput") {
    const tNode = newNode as LogicFlow.ScInputNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.text = "";
    tNode.interval = 0;
    tNode.pasteMode = false;
    tNode.repeatCount = 1;
    //文本输入使用的时间
    const timeUsedId = basic.uuid();
    tNode.outParams = [
      {
        id: timeUsedId,
        path: [timeUsedId],
        dataType: "number",
        name: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "scScreenshot") {
    const tNode = newNode as LogicFlow.ScScreenshotNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.screenshotType = "full";
    tNode.savePath = "";
    tNode.region = { x: 0, y: 0, w: 1920, h: 1080 };
    tNode.saveToClipboard = false;

    //截图保存的文件路径
    const savePathId = basic.uuid();
    tNode.outParams = [
      {
        id: savePathId,
        path: [savePathId],
        dataType: "string",
        name: "save_path",
      },
    ];
  } else if (newNode.type === "documentExtractor") {
    const tNode = newNode as LogicFlow.DocumentExtractorNode;
    tNode.inParams = [{ id: basic.uuid(), name: "input", dataType: "string" }];
    tNode.documentPath = "";
    tNode.ocrId = undefined;
    tNode.maxChars = 5000;

    const textId = basic.uuid();
    const metaId = basic.uuid();
    const chunksId = basic.uuid();
    const rawId = basic.uuid();
    const timeUsedMsId = basic.uuid();
    tNode.outParams = [
      {
        id: textId,
        path: [textId],
        dataType: "string",
        name: "text",
        fieldKey: "text",
      },
      {
        id: metaId,
        path: [metaId],
        dataType: "object",
        name: "meta",
        fieldKey: "meta",
      },
      {
        id: chunksId,
        path: [chunksId],
        dataType: "arrObject",
        name: "chunks",
        fieldKey: "chunks",
      },
      {
        id: rawId,
        path: [rawId],
        dataType: "object",
        name: "raw",
        fieldKey: "raw",
      },
      {
        id: timeUsedMsId,
        path: [timeUsedMsId],
        dataType: "number",
        name: "time_used(ms)",
        fieldKey: "time_used(ms)",
      },
    ];
  } else if (newNode.type === "memoryWrite") {
    const tNode = newNode as LogicFlow.MemoryWriteNode;
    tNode.memoryId = "";
    tNode.writeText = "";
    tNode.delayAfterAction = 0;

    const writeTextId = basic.uuid();
    tNode.inParams = [
      { id: writeTextId, name: "writeText", dataType: "string", value: "" },
    ];

    const okId = basic.uuid();
    const memoryIdId = basic.uuid();
    const storagePathId = basic.uuid();
    const timeUsedMsId = basic.uuid();
    tNode.outParams = [
      {
        id: okId,
        path: [okId],
        dataType: "boolean",
        name: "ok",
        fieldKey: "ok",
      },
      {
        id: memoryIdId,
        path: [memoryIdId],
        dataType: "string",
        name: "memoryId",
        fieldKey: "memoryId",
      },
      {
        id: storagePathId,
        path: [storagePathId],
        dataType: "string",
        name: "storagePath",
        fieldKey: "storagePath",
      },
      {
        id: timeUsedMsId,
        path: [timeUsedMsId],
        dataType: "number",
        name: "timeUsedMs",
        fieldKey: "timeUsedMs",
      },
    ];
  } else if (newNode.type === "memoryRead") {
    const tNode = newNode as LogicFlow.MemoryReadNode;
    tNode.memoryId = "";
    tNode.queryTexts = [{ id: basic.uuid(), value: "" }];
    tNode.matchThreshold = 0.5;
    tNode.topK = 10;
    tNode.delayAfterAction = 0;

    tNode.inParams = [
      {
        id: basic.uuid(),
        name: "input",
        dataType: "string",
      },
    ];

    const resultsId = basic.uuid();
    const contentId = basic.uuid();
    const rawId = basic.uuid();
    const timeUsedMsId = basic.uuid();
    tNode.outParams = [
      {
        id: resultsId,
        path: [resultsId],
        dataType: "arrObject",
        name: "results",
        fieldKey: "results",
      },
      {
        id: contentId,
        path: [contentId],
        dataType: "string",
        name: "content",
        fieldKey: "content",
      },
      {
        id: rawId,
        path: [rawId],
        dataType: "object",
        name: "raw",
        fieldKey: "raw",
      },
      {
        id: timeUsedMsId,
        path: [timeUsedMsId],
        dataType: "number",
        name: "timeUsedMs",
        fieldKey: "timeUsedMs",
      },
    ];
  } else if (newNode.type === "annotation") {
    const tNode = newNode as LogicFlow.AnnotationNode;
    tNode.text = "";
    tNode.fontSize = 14;
    tNode.fontColor = "#6b6b6b";
    tNode.bold = false;
    tNode.italic = false;
    tNode.hAlign = "left";
    tNode.vAlign = "top";
    tNode.autoNewline = true;
    tNode.hideTitle = true;
    tNode.bgColor = "#FFFBE6";
    tNode.bgOpacity = 100;
    // 静态节点不参与执行，清空锚点/出入参避免连线干扰
    tNode.dots = [];
    tNode.inParams = [];
    tNode.outParams = [];
    tNode.errorHandling = undefined;
  } else if (newNode.type === "richText") {
    const tNode = newNode as LogicFlow.RichTextNode;
    tNode.content = [
      {
        type: "paragraph",
        children: [{ text: "" }],
      },
    ];
    tNode.bgColor = "#ffffff";
    tNode.padding = { all: 8 };
    tNode.showShadow = false;
    tNode.radius = { all: 6 };
    tNode.border = [];
    tNode.dots = [];
    tNode.inParams = [];
    tNode.outParams = [];
    tNode.errorHandling = undefined;
  } else if (newNode.type === "backdrop") {
    const tNode = newNode as LogicFlow.BackdropNode;
    tNode.bgColor = "#F5F7FA";
    tNode.bgOpacity = 60;
    tNode.bgImage = "";
    tNode.hideTitle = true;
    tNode.padding = { all: 12 };
    tNode.showShadow = false;
    tNode.radius = { all: 8 };
    tNode.border = [];
    tNode.dots = [];
    tNode.inParams = [];
    tNode.outParams = [];
    tNode.errorHandling = undefined;
  } else if (newNode.type === "drawingBoard") {
    const tNode = newNode as LogicFlow.DrawingBoardNode;
    tNode.drawImage = "";
    tNode.bgColor = "#ffffff";
    tNode.padding = { all: 0 };
    tNode.showShadow = false;
    tNode.radius = { all: 4 };
    tNode.border = [];
    tNode.dots = [];
    tNode.inParams = [];
    tNode.outParams = [];
    tNode.errorHandling = undefined;
  }
};

const getFromDotByDirection = (node: LogicFlow.Node, direction: string) => {
  const dots = node.dots;
  switch (direction) {
    case "leftToRight":
      return dots.find((d) => d.position === "right");
    case "rightToLeft":
      return dots.find((d) => d.position === "left");
    case "topToBottom":
      return dots.find((d) => d.position === "bottom");
    case "bottomToTop":
      return dots.find((d) => d.position === "top");
    default:
      return undefined;
  }
};

const getToDotByDirection = (node: LogicFlow.Node, direction: string) => {
  const dots = node.dots;
  switch (direction) {
    case "leftToRight":
      return dots.find((d) => d.position === "left");
    case "rightToLeft":
      return dots.find((d) => d.position === "right");
    case "topToBottom":
      return dots.find((d) => d.position === "top");
    case "bottomToTop":
      return dots.find((d) => d.position === "bottom");
    default:
      return undefined;
  }
};

// 获取新连接线值
const getNewLine = (fromNode?: LogicFlow.Node, toNode?: LogicFlow.Node) => {
  if (!fromNode || !toNode) {
    return undefined;
  }
  const fromDot = getFromDotByDirection(
    fromNode,
    fromNode.dotsDirection || "leftToRight",
  );
  const toDot = getToDotByDirection(
    toNode,
    toNode.dotsDirection || "leftToRight",
  );
  if (!fromDot || !toDot) {
    return null;
  }
  const newLine: LogicFlow.Line = {
    id: basic.uuid(),
    fromNodeId: fromNode.id,
    fromDotId: fromDot.id,
    toNodeId: toNode.id,
    toDotId: toDot.id,
  };
  return newLine;
};

const filterNodeDots = (
  nodeType: string,
  dotsDirection: string,
  lineStyle: Block.FlowLineStyle,
  dots: LogicFlow.Dot[],
): Draw.FlowDot[] => {
  let newDots: LogicFlow.Dot[] = dots;
  if (nodeType === "circle") {
    // 需要特殊处理的节点类型
  }
  if (["leftToRight", "rightToLeft"].includes(dotsDirection)) {
    newDots = dots.filter((d) => ["left", "right"].includes(d.position));
  } else if (["topToBottom", "bottomToTop"].includes(dotsDirection)) {
    newDots = dots.filter((d) => ["left", "right"].includes(d.position));
  }

  return newDots.map((dot) => {
    const fDot = isFromDot(dotsDirection, dot.position);
    const tDot = isToDot(dotsDirection, dot.position);
    let size = 8;
    let color = "gray";
    let shape = nodeType || "circle";
    let hoverSize = 16;
    let hoverShape = nodeType || "circle";
    let hoverColor = "blue";
    let dotType = "from";
    if (fDot) {
      size = lineStyle.fromDotSize;
      color = lineStyle.fromDotColor;
      shape = lineStyle.fromDotShape;
      hoverSize = lineStyle.fromDotHoverSize;
      hoverColor = lineStyle.fromDotHoverColor;
      dotType = "from";
    }
    if (tDot) {
      size = lineStyle.toDotSize;
      color = lineStyle.toDotColor;
      shape = lineStyle.toDotShape;
      hoverSize = lineStyle.toDotHoverSize;
      hoverColor = lineStyle.toDotHoverColor;
      dotType = "to";
    }
    const newDot: Draw.FlowDot = {
      id: dot.id,
      position: dot.position,
      refId: dot.refId,
      refType: dot.refType,
      shape: shape,
      size,
      color,
      hoverSize,
      hoverColor,
      hoverShape,
      addable: fDot,
      dotType,
    };
    return newDot;
  });
};

// 判断点是否是输出点
const isFromDot = (dotsDirection: string, dotPos: string) => {
  switch (dotsDirection) {
    case "leftToRight":
      return dotPos === "right";
    case "rightToLeft":
      return dotPos === "left";
    case "topToBottom":
      return dotPos === "bottom";
    case "bottomToTop":
      return dotPos === "top";
    default:
      return false;
  }
};

// 判断点是否是输入点
const isToDot = (dotsDirection: string, dotPos: string) => {
  switch (dotsDirection) {
    case "leftToRight":
      return dotPos === "left";
    case "rightToLeft":
      return dotPos === "right";
    case "topToBottom":
      return dotPos === "top";
    case "bottomToTop":
      return dotPos === "bottom";
    default:
      return false;
  }
};

// 是否是能跑测试的节点
const isTestRunableNode = (nodeType: string) => {
  return ["code"].includes(nodeType);
};

// 没有操作的卡片
const noActionsNode = (nodeType: string) => {
  return ["start", "end"].includes(nodeType);
};

const getFlowDataTypeOptions = (
  fileType?: string,
  dataTypesRequired?: string[],
) => {
  let fType = fileType;
  if (
    !isEmpty(dataTypesRequired) &&
    !dataTypesRequired.find(
      (t) => t.startsWith("file") || t.startsWith("arrFile"),
    )
  ) {
    fType = "noFile";
  }

  const allDataTypes = FLOW_VAR_DATATYPES.filter((item) => {
    if (!isEmpty(dataTypesRequired)) {
      if (!dataTypesRequired.includes(item.type)) {
        return false;
      }
    }
    if (fType === "noFile") {
      if (item.type.startsWith("file") || item.type.startsWith("arrFile")) {
        return false;
      }
      return true;
    }
    return true;
  });
  const fileOptions = allDataTypes
    .filter((item) => item.type.startsWith("file"))
    .map((item) => {
      return { value: item.type, label: item.name };
    });
  const arrFileOptions: UI.Option[] = allDataTypes
    .filter((item) => item.type.startsWith("arrFile"))
    .map((item) => {
      return { value: item.type, label: item.name };
    });
  const arrOptions: UI.Option[] = allDataTypes
    .filter(
      (item) => item.type.startsWith("arr") && !item.type.startsWith("arrFile"),
    )
    .map((item) => {
      return { value: item.type, label: item.name, children: [] } as UI.Option;
    })
    .concat(
      fType === "noFile"
        ? []
        : [
            {
              value: "arrFile",
              label: "File",
              children: arrFileOptions || [],
            },
          ],
    );
  const options: UI.Option[] = allDataTypes
    .filter(
      (item) => !(item.type.startsWith("arr") || item.type.startsWith("file")),
    )
    .map((item) => {
      return { value: item.type, label: item.name, children: [] } as UI.Option;
    })
    .concat(
      [
        { value: "file", label: "File", children: fileOptions },
        { value: "array", label: "Array", children: arrOptions },
      ].filter((item) => {
        if (fType === "noFile" && item.value === "file") {
          return false;
        }
        return true;
      }),
    );
  return options;
};

const getVarDataType = (type: string) => {
  // 兼容旧数据：array 作为通用数组类型，映射为标准 arrObject
  const normType = type === "array" ? "arrObject" : type;
  return FLOW_VAR_DATATYPES.find((item) => item.type === normType);
};

export default {
  isDeletableNode,
  getSysNodeTypes,
  getNewNodePos,
  getNewNode,
  filterNodeDots,
  isFromDot,
  isToDot,
  isTestRunableNode,
  noActionsNode,
  getFlowDataTypeOptions,
  getVarDataType,
  syncComputerPerformanceOutParams,
  VAR_PARAM_FLAG,
};
