import { BlockType, FUNC_TYPES, DEFAULT_BLOCK_SIZE } from "enums";
import { getBlockType } from "@/pluginSdk/registry";
import {
  cloneDeep,
  flatMap,
  groupBy,
  head,
  isEmpty,
  keysIn,
  maxBy,
  minBy,
  pick,
  reverse,
  unionBy,
  uniq,
  uniqBy,
} from "lodash";
import { CSSProperties } from "react";
import { chars, basic, filter as filterUtils, expression } from "utils";
import fatStyle from "./fatStyle";
import componentStyle from "./componentStyle";
import timeUtil from "./time";
import { replaceBoardVariables } from "./boardVariable";
import {
  DEFAULT_CODE_JAVASCRIPT,
  DEFAULT_CODE_PYTHON,
} from "./codeReturn";
import {
  DEFAULT_TERMINAL_BASH,
  DEFAULT_TERMINAL_CMD,
  DEFAULT_TERMINAL_POWERSHELL,
} from "./terminalCommand";

// 时间过滤器连线使用的维度。只表示“把查询时间交给目标卡片”，不生成数据过滤条件
const TIME_FILTER_DIMENSION = "[time]";
const TIME_QUERY_START = "__timeStart__";
const TIME_QUERY_END = "__timeEnd__";
const TIME_QUERY_RELATIVE = "__timeRelative__";

/**
 * 创建空的子组件容器 - AgentCode
 */
const createEmptyBox = (): BlockOptions.ItemsBox => ({
  id: basic.uuid(),
  blocks: [],
});

// 新的组件属性拼接
const createNewBlock = (
  layout: Block.GridLayout,
  type: string,
  boardId: string,
) => {
  const wConf = getDefaultBlockConf(type);
  const groupSize = DEFAULT_BLOCK_SIZE[BlockType.group];
  const newItem: Block.Item = {
    id: layout.i,
    boardId: boardId,
    type: type,
    layout: {
      w: type === BlockType.group ? groupSize.w : layout.w,
      h: type === BlockType.group ? groupSize.h : layout.h,
      x: layout.x,
      y: layout.y,
    },
    reqParams: {
      queries: [
        {
          id: basic.uuid(),
          refId: "A",
          queryMode: "metric",
          type: "query",
          show: true,
          dataConfig: {
            dsTableId: "",
            filters: [],
            funcs: [],
            queryType: "range",
          },
        },
      ],
    },
    showTitle: wConf.showTitle,
    commonOptions: componentStyle.applyToNewBlock(
      type,
      wConf.commonOptions,
      PANEL_DEFAULT_CONF,
    ),
    options: wConf.options,
  };
  return newItem;
};

type LegacyCommonOptions = Partial<Block.CommonOptions> & {
  legend?: Block.Legend & { displayValues?: string[] };
};

const readLegacyCommonOptions = (item?: Block.Item) => {
  return (item?.options as { base?: LegacyCommonOptions } | undefined)?.base;
};

// 旧配置把图例展示值写在 displayValues，模型字段是 displayValue
const normalizeLegacyCommonOptions = (legacy: LegacyCommonOptions) => {
  const next: LegacyCommonOptions = { ...legacy };
  if (next.legend?.displayValues && !next.legend.displayValue) {
    next.legend = {
      ...next.legend,
      displayValue: next.legend.displayValues,
    };
    delete (next.legend as { displayValues?: string[] }).displayValues;
  }
  return next;
};

// commonOptions 为准，嵌套对象合并，数组和标量用旧值补齐
const mergeCommonOptions = (
  common?: Block.CommonOptions,
  legacy?: LegacyCommonOptions,
) => {
  if (!legacy || isEmpty(legacy)) {
    return common;
  }
  const normalized = normalizeLegacyCommonOptions(legacy);
  const next: Block.CommonOptions = { ...common };
  (Object.keys(normalized) as (keyof LegacyCommonOptions)[]).forEach((key) => {
    const value = normalized[key];
    if (value === undefined) {
      return;
    }
    const prev = next[key as keyof Block.CommonOptions];
    if (
      value &&
      prev &&
      typeof value === "object" &&
      typeof prev === "object" &&
      !Array.isArray(value) &&
      !Array.isArray(prev)
    ) {
      (next as Record<string, unknown>)[key] = { ...prev, ...value };
      return;
    }
    (next as Record<string, unknown>)[key] = value;
  });
  return next;
};

// 卡片渲染时兼容已经写进 options.base 的旧公共配置
const resolvePanelOptions = (item?: Block.Item) => {
  return mergeCommonOptions(item?.commonOptions, readLegacyCommonOptions(item));
};

// 不改原对象，供画布渲染时套用旧公共配置
const withLegacyCommonOptions = (item: Block.Item): Block.Item => {
  const legacy = readLegacyCommonOptions(item);
  if (!legacy || isEmpty(legacy)) {
    return item;
  }
  return {
    ...item,
    commonOptions: mergeCommonOptions(item.commonOptions, legacy) || {},
  };
};

// 打开配置时把 options.base 整份迁回 commonOptions，避免后续修改被旧值盖住
const migratePanelOptions = (item: Block.Item): Block.Item => {
  const legacy = readLegacyCommonOptions(item);
  if (!legacy || isEmpty(legacy)) {
    return item;
  }
  const nextOptions = { ...item.options } as { base?: LegacyCommonOptions };
  delete nextOptions.base;
  return {
    ...item,
    commonOptions: mergeCommonOptions(item.commonOptions, legacy) || {},
    options: nextOptions as BlockOptions.Instance,
  };
};

const toBorderSide = (side?: { color?: string; with?: number }) => {
  const width = side?.with ?? 0;
  const color = side?.color || "transparent";
  return `${width}px solid ${color}`;
};

// 获取卡片样式配置
const getPanelStyle = (item: Block.Item) => {
  const base = resolvePanelOptions(item);
  if (!base) {
    return {};
  }
  const style: CSSProperties = {};
  if (base.bgColor) {
    style.backgroundColor = base.bgColor;
  }
  if (base.radius) {
    const radius = fatStyle.getRadiuValues(base.radius, 0);
    style.borderTopLeftRadius = radius.topLeft;
    style.borderTopRightRadius = radius.topRight;
    style.borderBottomLeftRadius = radius.bottomLeft;
    style.borderBottomRightRadius = radius.bottomRight;
    style.overflow = "hidden";
  }
  const borders = base.border;
  if (borders && borders.length > 0) {
    const border = fatStyle.getBorderValues(borders, {
      id: "default",
      position: "all",
      width: 1,
      color: "#ccccdc12",
    });
    style.borderLeft = toBorderSide(border.left);
    style.borderTop = toBorderSide(border.top);
    style.borderRight = toBorderSide(border.right);
    style.borderBottom = toBorderSide(border.bottom);
  }
  if (base.padding) {
    const padding = fatStyle.getPaddingValues(base.padding, 0, 0, 0, 0);
    style.paddingTop = padding.top;
    style.paddingRight = padding.right;
    style.paddingBottom = padding.bottom;
    style.paddingLeft = padding.left;
  }
  if (base.showShadow) {
    style.boxShadow = base.shadow || "0px 0px 4px 0px rgba(0, 0, 0, 0.2)";
  } else if (base.showShadow === false) {
    style.boxShadow = "none";
  }
  return style;
};

// 数据项排序名称
const getQueryOrderName = (queries?: Block.Query[]) => {
  const refIds =
    queries
      ?.map((query) => query.refId?.toLowerCase() || "")
      .filter((n) => n) || [];
  if (isEmpty(refIds)) {
    return "A";
  }
  const char = chars.getNextAToZChar(refIds);
  return char.toUpperCase();
};

// 获取query操作函数名称
const getQueryFuncNameByFunc = (func: Block.DataFunction) => {
  const funcId = func.funcId;
  const funcType = FUNC_TYPES.find((item) =>
    item?.children?.find((c) => c.funcId === funcId),
  );
  const name =
    funcType?.children?.find((c) => c.funcId === funcId)?.name || "--";
  if (func.type === "aggregate" && !isEmpty(func.dimensions)) {
    return name + " by";
  }
  return name;
};

// 事件过滤的维度是数据源列 id，查询 keyword 需要数据库列名
type ResolveFilterKeyword = (
  query: Block.Query,
  dsColId?: string,
) => string | undefined;

const toFilterKeyword = (
  query: Block.Query,
  dsColId: string | undefined,
  resolveFilterKeyword?: ResolveFilterKeyword,
) => {
  if (!dsColId) {
    return dsColId;
  }
  return resolveFilterKeyword?.(query, dsColId) || dsColId;
};

const hasEventFilterValue = (value?: string) => String(value ?? "").trim() !== "";

const eventOutDimension = (
  params: Action.ActionData | undefined,
  outDimension?: string,
) => {
  if (!outDimension || outDimension === "[value]") {
    return undefined;
  }
  return params?.dimensions?.find((d) => d?.dsColId === outDimension);
};

// 过滤掉reqParams中不符合规范的参数
const makeQueryRepParams = (
  repParams: Block.ReqParams,
  eventItems: EventAction.EventItem[],
  resolveFilterKeyword?: ResolveFilterKeyword,
  variableValues?: Record<string, string>,
) => {
  const cloneOne = cloneDeep(repParams);
  if (variableValues && Object.keys(variableValues).length > 0) {
    cloneOne.queries.forEach((query) => {
      const applyValue = (filters?: Block.Filter[]) =>
        (filters || []).map((item) => {
          const raw = item.value == null ? "" : String(item.value);
          if (raw.indexOf("$") < 0) {
            return item;
          }
          return {
            ...item,
            value: replaceBoardVariables(raw, variableValues),
          };
        });
      if (query.dataConfig?.filters) {
        query.dataConfig.filters = applyValue(query.dataConfig.filters);
      }
      if (query.tableConfig?.filters) {
        query.tableConfig.filters = applyValue(query.tableConfig.filters);
      }
    });
  }

  // 关联事件
  const rItems = eventItems.filter(
    (e) => e.type === "relate" || e.type === "filter",
  );
  // 下钻事件
  const dItems = eventItems.filter((e) => e.type === "drill");

  return {
    ...cloneOne,
    queries: cloneOne.queries.map((q) => {
      if (q.type === "query") {
        const cFilters =
          q.dataConfig?.filters.filter(
            (item) => item.id && item.keyword && item.operator && item.value,
          ) || [];
        const filters = makeEventFilters(
          rItems,
          dItems,
          cFilters,
          q,
          resolveFilterKeyword,
        );
        const cFuncs = q.dataConfig?.funcs || [];
        const funcs = makeEventFuncs(rItems, dItems, cFuncs, q.id);
        return {
          ...q,
          dataConfig: {
            ...q.dataConfig,
            filters,
            funcs,
          },
          tableConfig: applyTableEventQuery(q, filters, dItems),
        };
      } else {
        return q;
      }
    }),
  };
};

// 数据表查询不走 funcs，下钻/联动要写进 tableConfig 的过滤和分组
const applyTableEventQuery = (
  query: Block.Query,
  eventFilters: Block.Filter[],
  dItems: EventAction.EventItem[],
) => {
  if ((query.queryMode || "metric") !== "table") {
    return query.tableConfig;
  }
  const tableConfig = query.tableConfig || {};
  const baseFilters =
    tableConfig.filters?.filter(
      (item) => item.id && item.keyword && item.operator && item.value,
    ) || [];
  const addedFilters = eventFilters.filter(
    (item) => item.id.includes("drill_") || item.id.includes("relate_"),
  );
  const drillGroupIds = dItems.flatMap((item) =>
    (item.params?.drillDimensions || [])
      .map((dim) => dim.dsColId)
      .filter((id): id is string => !!id),
  );
  return {
    ...tableConfig,
    filters: unionBy(
      baseFilters.concat(addedFilters),
      (f) => `${f.keyword ?? ""}${f.operator ?? ""}${f.value ?? ""}`,
    ),
    groups: uniq([...(tableConfig.groups || []), ...drillGroupIds]),
  };
};

// 创建关联过滤条件
const makeEventFilters = (
  rItems: EventAction.EventItem[],
  dItems: EventAction.EventItem[],
  filters: Block.Filter[],
  query: Block.Query,
  resolveFilterKeyword?: ResolveFilterKeyword,
) => {
  const queryId = query.id;
  let newFilters = filters;
  // 关联过滤
  const rFilters: Block.Filter[] = [];
  // 下钻过滤
  const dFilters: Block.Filter[] = [];
  const usedActionIds: string[] = [];
  // 关联过滤
  rItems.forEach((item) => {
    item.pipeLines?.forEach((line) => {
      const lineIn = line?.in;
      const lineOut = line?.out;
      if (
        lineOut?.dimension === TIME_FILTER_DIMENSION ||
        lineIn?.dimension === TIME_FILTER_DIMENSION
      ) {
        return;
      }
      if (lineIn?.queryId === queryId) {
        const params = item?.params;
        let value: string = String(params.mValue);
        if (lineOut?.dimension !== "[value]") {
          const dimension = params.dimensions?.find(
            (d) => d?.dsColId === lineOut?.dimension,
          );
          value = dimension?.value ?? "";
        }
        if (lineIn?.dimension !== "[value]") {
          const dimension = eventOutDimension(params, lineOut?.dimension);
          usedActionIds.push(line.actionId);
          if (!hasEventFilterValue(value)) {
            return;
          }
          const newFilter: Block.Filter = {
            id: line?.actionId + "relate_" + basic.uuid(),
            keyword: toFilterKeyword(
              query,
              lineIn?.dimension,
              resolveFilterKeyword,
            ),
            operator: dimension?.operator || lineIn?.operator,
            value,
          };
          rFilters.push(newFilter);
        }
      }
    });
  });
  // 下钻过滤
  dItems.forEach((item) => {
    const dimensions = item.params?.dimensions || [];
    dimensions.forEach((dimension) => {
      const newFilter: Block.Filter = {
        id: item.actionId + "drill_" + basic.uuid(),
        keyword: toFilterKeyword(query, dimension.dsColId, resolveFilterKeyword),
        operator: "equal",
        value: dimension?.value,
      };
      dFilters.push(newFilter);
    });
  });
  newFilters = newFilters
    .filter(
      (item) => !usedActionIds.find((id) => item.id.startsWith(id + "relate_")),
    )
    .concat(rFilters)
    .concat(dFilters);

  return unionBy(
    newFilters,
    (f) => `${f.keyword ?? ""}${f.operator ?? ""}${f.value ?? ""}`,
  );
};

// 创建关联Funcs用户过滤指标值
const makeEventFuncs = (
  rItems: EventAction.EventItem[],
  dItems: EventAction.EventItem[],
  funcs: Block.DataFunction[],
  queryId: string,
) => {
  // 关联函数
  const rFuncs: Block.DataFunction[] = [];

  const usedActionIds: string[] = [];
  rItems?.forEach((item) =>
    item?.pipeLines?.forEach((line) => {
      const lineIn = line?.in;
      const lineOut = line?.out;
      if (
        lineOut?.dimension === TIME_FILTER_DIMENSION ||
        lineIn?.dimension === TIME_FILTER_DIMENSION
      ) {
        return;
      }
      if (lineIn?.queryId === queryId && lineIn?.dimension === "[value]") {
        const params = item?.params;
        let value: string = String(params.mValue);
        const dimension = eventOutDimension(params, lineOut?.dimension);
        if (lineOut?.dimension !== "[value]") {
          value = dimension?.value ?? "";
        }
        usedActionIds.push(line.actionId);
        if (!hasEventFilterValue(value)) {
          return;
        }
        const newFunc: Block.DataFunction = {
          id: line?.actionId + "relate_" + basic.uuid(),
          funcId: filterUtils.getFuncIdByOperator(
            dimension?.operator || lineIn.operator,
          ),
          type: "binary",
          value,
        };
        rFuncs.push(newFunc);
      }
    }),
  );

  const newFuncs = funcs
    .filter(
      (item) => !usedActionIds.find((id) => item.id.startsWith(id + "relate_")),
    )
    .concat(rFuncs);
  // 下钻函数
  dItems.forEach((dItem) => {
    const drillDims = dItem.params?.drillDimensions || [];
    // 找到查询中最后的聚合函数。不能用 lodash reverse，它会把函数顺序原地倒掉
    const rangeFunc = newFuncs
      .slice()
      .reverse()
      .find((item) => item.type === "range");
    const newDimensions = drillDims.map((drillDim) => {
      return {
        id: basic.uuid(),
        dsColumnId: drillDim.dsColId,
      };
    });
    if (rangeFunc) {
      const rDimensions = rangeFunc.dimensions || [];

      rangeFunc.dimensionsType = "custom";
      rangeFunc.dimensions = uniqBy(
        [...rDimensions, ...newDimensions],
        "dsColumnId",
      );
    } else {
      const newFunc: Block.DataFunction = {
        id: dItem.actionId + "relate_" + basic.uuid(),
        funcId: "avg_over_time",
        type: "range",
        dimensionsType: "custom",
        value: "interval",
        dimensions: newDimensions,
      };
      newFuncs.unshift(newFunc);
    }
  });
  return newFuncs;
};

const FLOW_DEFAULT_CONF: LogicFlow.Flow = {
  id: "",
  version: "0.0.1",
  mode: "card",
  orient: "horizontal",
  zoomType: "auto",
  zoom: 100,
  lines: [],
  nodes: [],
};

const FLOW_TOOLBAR_DEFAULT_CONF: Block.FlowToolbar = {
  show: true,
  showMode: "hover",
  bgColor: "#ffffff",
  position: "bottom",
  showShadow: true,
  radius: { all: 10 },
  border: [],
  padding: { top: 4, bottom: 4, left: 8, right: 8 },
};

const FLOW_STYLE_DEFAULT_CONF: BlockOptions.FlowStyle = {
  line: {
    routeType: "smooth",
    color: "#A2B1C3",
    lineStyle: "solid",
    hoverColor: "#006aff",
    hoverStyle: "none",
    fromDotColor: "#c1c1c1",
    fromDotHoverColor: "#006aff",
    toDotColor: "#c1c1c1",
    toDotHoverColor: "#006aff",
    fromDotShape: "circle",
    toDotShape: "circle",
    fromDotSize: 8,
    toDotSize: 8,
    fromDotHoverSize: 16,
    toDotHoverSize: 16,
  },
  card: {
    bgColor: "white",
    showShadow: true,
    radius: { all: 8 },
    border: [],
    padding: { all: 0 },
  },
  running: {
    lineColor: "green",
    lineType: "dash",
    lineAnimation: "dashMove",
    cardBorderColor: "green",
    errorColor: "red",
  },
};

const PANEL_DEFAULT_CONF: Block.CommonOptions = {
  ...componentStyle.PANEL_STYLE_BUILTIN,
  theme: "classic",
  // 色彩，对齐 fat-notes PANEL_DEFAULT_CONF.graphTheme
  graphTheme: "classic",
};

/**
 * 组装卡片默认公共配置与私有配置 - AgentCode
 */
const makeDefaultBlockConf = (
  options: BlockOptions.Instance,
  commonOptions?: Block.CommonOptions,
  showTitle?: boolean,
): {
  showTitle?: boolean;
  commonOptions: Block.CommonOptions;
  options: BlockOptions.Instance;
} => ({
  showTitle,
  commonOptions: { ...PANEL_DEFAULT_CONF, ...commonOptions },
  options,
});

const getDefaultBlockConf = (
  type: string,
): {
  showTitle?: boolean;
  commonOptions: Block.CommonOptions;
  options: BlockOptions.Instance;
} => {
  if (type === BlockType.text) {
    return makeDefaultBlockConf(
      {
        text: {
          fontSize: undefined,
          fontColor: "#172634",
          bold: false,
          italic: false,
          hAlign: "center",
          vAlign: "middle",
          autoNewline: true,
          content: "",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 0 },
      },
    );
  }
  if (type === BlockType.markdown) {
    return makeDefaultBlockConf(
      {
        markdown: {
          content: "",
          fontSize: undefined,
          fontColor: "#172634",
          bold: false,
          italic: false,
          lineHeight: 1.6,
          scroll: true,
          openLinksInNewTab: true,
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
      },
    );
  }
  if (type === BlockType.rickText) {
    return makeDefaultBlockConf(
      {
        richText: {
          content: [
            {
              type: "paragraph",
              children: [{ text: "This is a Rich Text card." }],
            },
          ],
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
      },
    );
  }
  if (type === BlockType.dbSource) {
    return makeDefaultBlockConf({
      dbSource: {
        tabsPosition: "left",
      },
    });
  }
  if (type === BlockType.pic) {
    return makeDefaultBlockConf(
      {
        pic: {
          mode: "preview",
          fit: "contain",
          opacity: 1,
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 0 },
      },
      false,
    );
  }
  if (type === BlockType.video) {
    return makeDefaultBlockConf(
      {
        video: {
          fit: "contain",
          autoplay: false,
          loop: false,
          muted: false,
        },
      },
      {
        bgColor: "#111114",
        padding: { all: 0 },
      },
      false,
    );
  }
  if (type === BlockType.blockPanel) {
    return makeDefaultBlockConf({
      panel: {
        box: createEmptyBox(),
      },
    });
  }
  if (type === BlockType.mainPanel) {
    return makeDefaultBlockConf({
      mainPanel: {
        box: createEmptyBox(),
      },
    });
  }
  if (type === BlockType.secondaryPanel) {
    return makeDefaultBlockConf({
      secondaryPanel: {
        box: createEmptyBox(),
      },
    });
  }
  if (type === BlockType.primarySidebar) {
    return makeDefaultBlockConf({
      primarySidebar: {
        box: createEmptyBox(),
      },
    });
  }
  if (type === BlockType.statusBar) {
    return makeDefaultBlockConf(
      {
        statusBar: {
          box: createEmptyBox(),
        },
      },
      {
        bgColor: "#007ac2",
        padding: { all: 0 },
      },
      false,
    );
  }
  if (type === BlockType.menuBar) {
    return makeDefaultBlockConf(
      {
        menuBar: {
          customMenus: [],
        },
      },
      {
        padding: { all: 0 },
      },
      false,
    );
  }
  if (type === BlockType.functionPanel) {
    return makeDefaultBlockConf(
      {
        functionPanel: {
          box: createEmptyBox(),
        },
      },
      {
        border: [
          {
            id: basic.uuid(),
            position: "all",
            color: "#1677ff",
            width: 1,
          },
        ],
      },
    );
  }
  if (type === BlockType.functionRender) {
    return makeDefaultBlockConf(
      {
        functionRender: {
          funcId: "",
        },
      },
      undefined,
      true,
    );
  }
  if (type === BlockType.modal) {
    return makeDefaultBlockConf({
      modal: {
        width: 800,
        height: "60vh",
        centered: true,
        closable: true,
        keyboard: true,
        mask: true,
        maskClosable: true,
        box: createEmptyBox(),
      },
    });
  }
  if (type === BlockType.drawer) {
    return makeDefaultBlockConf({
      drawer: {
        placement: "right",
        size: 480,
        closable: true,
        keyboard: true,
        mask: true,
        maskClosable: true,
        box: createEmptyBox(),
      },
    });
  }
  if (type === BlockType.message) {
    return makeDefaultBlockConf({
      message: {
        contentType: "text",
        content: "",
        contentItemsBox: createEmptyBox(),
        type: "info",
        duration: 2000,
        pauseOnHover: true,
        icon: undefined,
      },
    });
  }
  if (type === BlockType.notification) {
    return makeDefaultBlockConf({
      notification: {
        title: "",
        descriptionType: "text",
        description: "",
        descriptionItemsBox: createEmptyBox(),
        type: "info",
        duration: 4500,
        placement: "topRight",
        closable: true,
        pauseOnHover: true,
        showProgress: false,
        icon: undefined,
        closeIcon: undefined,
      },
    });
  }
  if (type === BlockType.form) {
    return makeDefaultBlockConf(
      {
        form: {
          varName: undefined,
          labelAlign: "right",
          box: createEmptyBox(),
        },
      },
      {
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.tabs) {
    const boxId = basic.uuid();
    return makeDefaultBlockConf({
      tabs: {
        tabsPosition: "top",
        tabsType: "line",
        tabsSize: "middle",
        contentMargin: 4,
        selectedBox: boxId,
        boxs: [{ id: boxId, blocks: [] }],
      },
    });
  }
  if (type === BlockType.scene) {
    const boxId = basic.uuid();
    return makeDefaultBlockConf({
      scene: {
        selectedBox: boxId,
        boxs: [{ id: boxId, blocks: [] }],
      },
    });
  }
  if (type === BlockType.splitter) {
    return makeDefaultBlockConf(
      {
        splitter: {
          direction: "horizontal",
          panels: [
            {
              id: basic.uuid(),
              defaultSizeUnit: "%",
              minSizeUnit: "%",
              maxSizeUnit: "%",
              resizable: true,
              box: createEmptyBox(),
            },
            {
              id: basic.uuid(),
              defaultSizeUnit: "%",
              minSizeUnit: "%",
              maxSizeUnit: "%",
              resizable: true,
              box: createEmptyBox(),
            },
          ],
          lazy: false,
          collapsibleEnable: false,
          collapsible: {
            start: true,
            end: true,
            showCollapsibleIcon: "show",
          },
        },
      },
      {
        padding: { all: 0 },
      },
    );
  }
  if (type === BlockType.carousel) {
    const firstId = basic.uuid();
    const secondId = basic.uuid();
    return makeDefaultBlockConf(
      {
        carousel: {
          selectedBox: firstId,
          autoplay: false,
          autoplaySpeed: 3,
          dots: true,
          dotPlacement: "bottom",
          effect: "scrollx",
          speed: 500,
          infinite: true,
          arrows: false,
          draggable: true,
          pauseOnHover: true,
          slides: [
            { id: firstId, blocks: [] },
            { id: secondId, blocks: [] },
          ],
        },
      },
      {
        padding: { all: 0 },
      },
    );
  }
  if (type === BlockType.group) {
    return makeDefaultBlockConf(
      {
        group: {
          expand: false,
          box: createEmptyBox(),
          headerStyle: {
            bgColor: undefined,
            radius: { all: 0 },
            border: [
              {
                id: basic.uuid(),
                position: "all",
                width: 0,
                color: "#e8e8e8",
              },
            ],
          },
        },
      },
      {
        padding: { all: 0 },
      },
    );
  }
  if (type === BlockType.table) {
    return makeDefaultBlockConf({
      table: {
        tableSize: "small",
        colAlign: "left",
        paging: true,
        pageSize: 10,
        tableCols: [],
      },
    });
  }
  if (type === BlockType.heat) {
    return makeDefaultBlockConf({
      heat: {
        showLabel: true,
        graphType: "basic",
        calendarOrient: "horizontal",
        calendarSplitType: "none",
        colorRangeType: "gradient",
        gradientType: "blue",
        gradirentReverse: false,
        displayValues: [
          {
            id: "defult",
            operator: "default",
            color: "#1677FF",
            fontColor: "#ffffff",
            showValueType: "text",
          },
        ],
      },
    });
  }
  if (type === BlockType.radio) {
    return makeDefaultBlockConf(
      {
        radio: {
          formItemLabel: "",
          defaultValue: undefined,
          disabled: false,
          name: "",
          options: [],
          buttonStyle: "outline",
          optionType: "default",
          orientation: "horizontal",
          radioGroup: true,
          size: "middle",
          vertical: false,
          block: false,
          validateTrigger: ["onChange"],
          validateRuleIds: [],
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.checkbox) {
    return makeDefaultBlockConf(
      {
        checkbox: {
          formItemLabel: "",
          defaultValue: [],
          disabled: false,
          name: "",
          indeterminate: false,
          options: [],
          orientation: "vertical",
          validateTrigger: ["onChange"],
          validateRuleIds: [],
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.autoComplete) {
    return makeDefaultBlockConf(
      {
        autoComplete: {
          inputStyle: {
            size: "middle",
            width: "100%",
            height: undefined,
            bgColor: "#ffffff",
            showShadow: false,
            shadow: "0px 0px 4px 0px rgba(0, 0, 0, 0.2)",
            radius: { all: 6 },
            border: [
              {
                id: basic.uuid(),
                position: "all",
                color: "#d9d9d9",
                width: 1,
              },
            ],
          },
          placeholder: "",
          options: [],
          defaultValue: "",
          disabled: false,
          allowClear: true,
          backfill: false,
          defaultActiveFirstOption: true,
          defaultOpen: false,
          filterOption: true,
          popupMatchSelectWidth: true,
          size: "middle",
          status: undefined,
          variant: undefined,
          validateTrigger: ["onChange"],
          validateRuleIds: [],
          formItemLabel: "",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.cascader) {
    return makeDefaultBlockConf(
      {
        cascader: {
          placeholder: "",
          allowClear: true,
          autoClearSearchValue: true,
          changeOnSelect: false,
          defaultOpen: false,
          expandIcon: "",
          expandTrigger: "click",
          multiple: false,
          maxTagCount: "responsive",
          maxTagPlaceholder: "",
          maxTagTextLength: undefined,
          open: undefined,
          placement: "bottomLeft",
          size: "middle",
          status: undefined,
          variant: "outlined",
          options: [
            {
              label: "浙江",
              value: "zj",
              children: [
                { label: "杭州", value: "hz" },
                { label: "宁波", value: "nb" },
              ],
            },
            {
              label: "江苏",
              value: "js",
              children: [
                { label: "南京", value: "nj" },
                { label: "苏州", value: "sz" },
              ],
            },
          ],
          defaultValue: undefined,
          showCheckedStrategy: "SHOW_PARENT",
          showSearch: false,
          suffixIcon: "",
          disabled: false,
          validateTrigger: ["onChange"],
          validateRuleIds: [],
          formItemLabel: "",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.radar) {
    return makeDefaultBlockConf({
      radar: {
        graphType: "basic",
        displayMode: "single",
        maxValues: [],
      },
    });
  }
  if (type === BlockType.candlestick) {
    return makeDefaultBlockConf({
      candlestick: {
        upColor: "#ec0000",
        upBorderColor: "#8A0000",
        downColor: "#00da3c",
        downBorderColor: "#008F28",
        showLine: true,
        lineColor: "#1677ff",
        showDataZoom: true,
      },
    });
  }
  if (type === BlockType.line) {
    return makeDefaultBlockConf(
      {
        line: {
          graphType: "line",
          lineType: "default",
          showDataZoom: false,
          showSymbol: false,
          lineWidth: 2,
        },
      },
      {
        tooltip: {
          show: true,
          bgColor: "#ffffff",
          color: "#6f7782",
          activeColor: "#172634",
          type: "all",
          showShadow: true,
          radius: { all: 8 },
          padding: { all: 8 },
        },
        // 图例默认位于下方
        legend: {
          position: "bottom",
          markAlign: "left",
          markGraphType: "dot",
        },
      },
    );
  }
  if (type === BlockType.iframe) {
    return makeDefaultBlockConf({
      iframe: { url: "" },
    });
  }
  if (type === BlockType.excel) {
    return makeDefaultBlockConf(
      {
        excel: {
          storageType: "file",
          fileType: "xlsx",
          filePath: "",
          content: "",
        },
      },
      { padding: { all: 0 } },
    );
  }
  if (type === BlockType.word) {
    return makeDefaultBlockConf(
      {
        word: {
          storageType: "file",
          fileType: "docx",
          filePath: "",
          content: "",
        },
      },
      { padding: { all: 0 } },
    );
  }
  if (type === BlockType.ppt) {
    return makeDefaultBlockConf(
      {
        ppt: {
          storageType: "file",
          fileType: "md",
          filePath: "",
          darkMode: false,
          content: "",
        },
      },
      { padding: { all: 0 } },
    );
  }
  if (type === BlockType.pdf) {
    return makeDefaultBlockConf(
      {
        pdf: {
          filePath: "",
          content: "",
        },
      },
      { padding: { all: 0 } },
    );
  }
  if (type === BlockType.qrcode) {
    return makeDefaultBlockConf(
      {
        qrcode: {
          renderType: "canvas",
          icon: "",
          iconSize: 40,
          value: "",
          size: 160,
          color: "#000000",
          backgroundColor: "#ffffff",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 0 },
      },
    );
  }
  if (type === BlockType.clock) {
    return makeDefaultBlockConf(
      {
        clock: {
          enabled: true,
          autoStart: true,
          mode: "interval",
          interval: 5,
          intervalUnit: "minute",
          cron: "*/5 * * * *",
          time: "09:00",
          weekdays: [],
          onceAt: "",
          maxRuns: 0,
          payload: "",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
      true,
    );
  }
  if (type === BlockType.spider) {
    return makeDefaultBlockConf({
      spider: {
        type: "request",
        requestType: "post",
        outParamsType: "query",
        postParams: {},
        outParams: [],
      },
    });
  }
  if (type === BlockType.etlDag) {
    return makeDefaultBlockConf({
      etlDag: {
        etlFlow: { ...FLOW_DEFAULT_CONF, id: basic.uuid() },
        flowStyle: { ...FLOW_STYLE_DEFAULT_CONF },
        toolbar: { ...FLOW_TOOLBAR_DEFAULT_CONF },
      },
    });
  }
  if (type === BlockType.screenTask) {
    return makeDefaultBlockConf({
      screenTask: {
        screenFlow: { ...FLOW_DEFAULT_CONF, id: basic.uuid() },
        flowStyle: { ...FLOW_STYLE_DEFAULT_CONF },
        toolbar: { ...FLOW_TOOLBAR_DEFAULT_CONF },
      },
    });
  }
  if (type === BlockType.think) {
    return makeDefaultBlockConf({
      think: {
        thinkFlow: { ...FLOW_DEFAULT_CONF, id: basic.uuid() },
        flowStyle: { ...FLOW_STYLE_DEFAULT_CONF },
        toolbar: { ...FLOW_TOOLBAR_DEFAULT_CONF },
      },
    });
  }
  if (type === BlockType.button) {
    return makeDefaultBlockConf(
      {
        button: {
          text: "Button",
          autoInsertSpace: true,
          block: false,
          color: "default",
          danger: false,
          disabled: false,
          ghost: false,
          htmlType: "button",
          icon: "",
          iconPlacement: "start",
          loading: false,
          shape: "default",
          size: "middle",
          buttonType: "default",
          variant: "outlined",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.rate) {
    return makeDefaultBlockConf(
      {
        rate: {
          allowHalf: false,
          count: 5,
          character: "",
          tooltips: [],
          formItemLabel: "",
          size: "middle",
          activeColor: "#faad14",
          inactiveColor: "rgba(0, 0, 0, 0.06)",
          defaultValue: undefined,
          disabled: false,
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.input) {
    return makeDefaultBlockConf(
      {
        input: {
          inputStyle: {
            size: "middle",
            width: "100%",
            height: undefined,
            bgColor: "#ffffff",
            showShadow: false,
            shadow: "0px 0px 4px 0px rgba(0, 0, 0, 0.2)",
            radius: { all: 6 },
            border: [
              {
                id: basic.uuid(),
                position: "all",
                color: "#d9d9d9",
                width: 1,
              },
            ],
          },
          placeholder: "",
          inputType: "text",
          defaultValue: "",
          prefix: "",
          suffix: "",
          disabled: false,
          readOnly: false,
          allowClear: true,
          showCount: false,
          validateTrigger: ["onChange"],
          validateRuleIds: [],
          formItemLabel: "",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.datePicker) {
    return makeDefaultBlockConf(
      {
        datePicker: {
          format: "YYYY-MM-DD",
          placeholder: "",
          allowClear: true,
          defaultOpen: false,
          size: "middle",
          variant: "outlined",
          picker: "date",
          showTime: false,
          needConfirm: false,
          placement: "bottomLeft",
          inputReadOnly: false,
          defaultValue: undefined,
          disabled: false,
          validateTrigger: ["onChange"],
          validateRuleIds: [],
          formItemLabel: "",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.switch) {
    return makeDefaultBlockConf(
      {
        switch: {
          size: "middle",
          defaultValue: false,
          disabled: false,
          formItemLabel: "",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.slider) {
    return makeDefaultBlockConf(
      {
        slider: {
          defaultValue: 0,
          disabled: false,
          formItemLabel: "",
          dots: false,
          included: true,
          marks: {},
          max: 100,
          min: 0,
          range: false,
          reverse: false,
          step: 1,
          tooltip: {
            open: undefined,
            placement: "top",
          },
          vertical: false,
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.colorPicker) {
    return makeDefaultBlockConf(
      {
        colorPicker: {
          format: "hex",
          placeholder: "",
          allowClear: true,
          defaultOpen: false,
          size: "middle",
          variant: "outlined",
          defaultFormat: "hex",
          mode: "single",
          placement: "bottomLeft",
          showText: false,
          trigger: "click",
          arrow: true,
          disabledAlpha: false,
          disabledFormat: false,
          destroyOnHidden: false,
          defaultValue: "#1677ff",
          disabled: false,
          validateTrigger: ["onChange"],
          validateRuleIds: [],
          formItemLabel: "",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.select) {
    return makeDefaultBlockConf(
      {
        select: {
          inputStyle: {
            size: "middle",
            width: "100%",
            height: undefined,
            bgColor: "#ffffff",
            showShadow: false,
            shadow: "0px 0px 4px 0px rgba(0, 0, 0, 0.2)",
            radius: { all: 6 },
            border: [
              {
                id: basic.uuid(),
                position: "all",
                color: "#d9d9d9",
                width: 1,
              },
            ],
          },
          placeholder: "",
          options: [],
          defaultValue: undefined,
          prefix: "",
          suffix: "",
          disabled: false,
          readOnly: false,
          allowClear: true,
          showCount: false,
          validateTrigger: ["onChange"],
          validateRuleIds: [],
          formItemLabel: "",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }
  if (type === BlockType.mulitSelect) {
    return makeDefaultBlockConf(
      {
        mulitSelect: {
          inputStyle: {
            size: "middle",
            width: "100%",
            height: undefined,
            bgColor: "#ffffff",
            showShadow: false,
            shadow: "0px 0px 4px 0px rgba(0, 0, 0, 0.2)",
            radius: { all: 6 },
            border: [
              {
                id: basic.uuid(),
                position: "all",
                color: "#d9d9d9",
                width: 1,
              },
            ],
          },
          placeholder: "",
          options: [],
          defaultValue: [],
          prefix: "",
          suffix: "",
          disabled: false,
          readOnly: false,
          allowClear: true,
          showCount: false,
          validateTrigger: ["onChange"],
          validateRuleIds: [],
          formItemLabel: "",
        },
      },
      {
        bgColor: "#ffffff00",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
    );
  }

  if (type === BlockType.filter) {
    return makeDefaultBlockConf(
      {
        filter: {
          applyMode: "instant",
          fields: [],
        },
      },
      {
        bgColor: "#ffffff",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
      false,
    );
  }
  if (type === BlockType.timeFilter) {
    return makeDefaultBlockConf(
      {
        timeFilter: {
          relativeTime: "-1h",
        },
      },
      {
        bgColor: "#ffffff",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
      false,
    );
  }
  if (type === BlockType.variable) {
    return makeDefaultBlockConf(
      {
        variable: {
          applyMode: "instant",
          items: [
            {
              id: basic.uuid(),
              name: "value",
              label: "",
              control: "select",
              placeholder: "",
              defaultValue: "",
              options: [],
              showName: true,
              allowCustom: true,
            },
          ],
        },
      },
      {
        bgColor: "#ffffff",
        padding: { all: 8 },
        hideRelateLabel: true,
      },
      false,
    );
  }

  if (type === BlockType.code) {
    return makeDefaultBlockConf(
      {
        code: {
          language: "javascript",
          javascript: DEFAULT_CODE_JAVASCRIPT,
          python: DEFAULT_CODE_PYTHON,
          showTerminal: true,
          terminalPlacement: "bottom",
          theme: "dark",
          outKeys: [],
        },
      },
      {
        padding: { all: 0 },
      },
      true,
    );
  }

  if (type === BlockType.terminal) {
    return makeDefaultBlockConf(
      {
        terminal: {
          shell: "powershell",
          powershell: DEFAULT_TERMINAL_POWERSHELL,
          cmd: DEFAULT_TERMINAL_CMD,
          bash: DEFAULT_TERMINAL_BASH,
          cwd: "",
          showTerminal: true,
          terminalPlacement: "bottom",
          theme: "dark",
          timeout: 60,
        },
      },
      {
        padding: { all: 0 },
      },
      true,
    );
  }

  // 插件卡片使用注册时声明的默认配置，其余自定义组件保持空配置
  const pluginType = getBlockType(type);
  return makeDefaultBlockConf(
    cloneDeep(pluginType?.defaultOptions || {}) as BlockOptions.Instance,
    cloneDeep(pluginType?.defaultCommonOptions) as Block.CommonOptions,
    true,
  );
};

/**
 * 读取布局类组件中的子组件容器列表 - AgentCode
 */
const getLayoutBoxes = (item: Block.Item): BlockOptions.ItemsBox[] => {
  const options = item.options;
  if (!options) {
    return [];
  }
  switch (item.type) {
    case BlockType.blockPanel:
      return options.panel?.box ? [options.panel.box] : [];
    case BlockType.mainPanel:
      return options.mainPanel?.box ? [options.mainPanel.box] : [];
    case BlockType.secondaryPanel:
      return options.secondaryPanel?.box ? [options.secondaryPanel.box] : [];
    case BlockType.primarySidebar:
      return options.primarySidebar?.box ? [options.primarySidebar.box] : [];
    case BlockType.statusBar:
      return options.statusBar?.box ? [options.statusBar.box] : [];
    case BlockType.functionPanel:
      return options.functionPanel?.box ? [options.functionPanel.box] : [];
    case BlockType.modal:
      return options.modal?.box ? [options.modal.box] : [];
    case BlockType.drawer:
      return options.drawer?.box ? [options.drawer.box] : [];
    case BlockType.form:
      return options.form?.box ? [options.form.box] : [];
    case BlockType.group:
      return options.group?.box ? [options.group.box] : [];
    case BlockType.message:
      return options.message?.contentItemsBox
        ? [options.message.contentItemsBox]
        : [];
    case BlockType.notification:
      return options.notification?.descriptionItemsBox
        ? [options.notification.descriptionItemsBox]
        : [];
    case BlockType.tabs:
      return options.tabs?.boxs || [];
    case BlockType.scene:
      return options.scene?.boxs || [];
    case BlockType.splitter:
      return (options.splitter?.panels || [])
        .map((p) => p.box)
        .filter((box): box is BlockOptions.ItemsBox => !!box);
    case BlockType.carousel:
      return options.carousel?.slides || [];
    default:
      return [];
  }
};

/**
 * 读取容器内的子组件指针 - AgentCode
 */
const getBoxBlockRels = (
  box?: BlockOptions.ItemsBox,
): BlockOptions.BlockRel[] => box?.blocks || [];

/**
 * 将更新后的容器写回布局组件 - AgentCode
 */
const setLayoutBox = (
  item: Block.Item,
  nextBox: BlockOptions.ItemsBox,
): Block.Item => {
  const options = item.options || {};
  const patchOption = (
    key: keyof BlockOptions.Instance,
    current: object | undefined,
    extra?: object,
  ): Block.Item => ({
    ...item,
    options: {
      ...options,
      [key]: { ...current, ...extra },
    },
  });
  switch (item.type) {
    case BlockType.blockPanel:
      return patchOption("panel", options.panel, { box: nextBox });
    case BlockType.mainPanel:
      return patchOption("mainPanel", options.mainPanel, { box: nextBox });
    case BlockType.secondaryPanel:
      return patchOption("secondaryPanel", options.secondaryPanel, {
        box: nextBox,
      });
    case BlockType.primarySidebar:
      return patchOption("primarySidebar", options.primarySidebar, {
        box: nextBox,
      });
    case BlockType.statusBar:
      return patchOption("statusBar", options.statusBar, { box: nextBox });
    case BlockType.functionPanel:
      return patchOption("functionPanel", options.functionPanel, {
        box: nextBox,
      });
    case BlockType.modal:
      return patchOption("modal", options.modal, { box: nextBox });
    case BlockType.drawer:
      return patchOption("drawer", options.drawer, { box: nextBox });
    case BlockType.form:
      return patchOption("form", options.form, { box: nextBox });
    case BlockType.group:
      return patchOption("group", options.group, { box: nextBox });
    case BlockType.message:
      return patchOption("message", options.message, {
        contentItemsBox: nextBox,
      });
    case BlockType.notification:
      return patchOption("notification", options.notification, {
        descriptionItemsBox: nextBox,
      });
    case BlockType.tabs: {
      const boxs = options.tabs?.boxs || [];
      return patchOption("tabs", options.tabs, {
        boxs: boxs.map((b) => (b.id === nextBox.id ? nextBox : b)),
      });
    }
    case BlockType.scene: {
      const boxs = options.scene?.boxs || [];
      return patchOption("scene", options.scene, {
        boxs: boxs.map((b) => (b.id === nextBox.id ? nextBox : b)),
      });
    }
    case BlockType.splitter: {
      const panels = options.splitter?.panels || [];
      return patchOption("splitter", options.splitter, {
        panels: panels.map((p) =>
          p.box?.id === nextBox.id ? { ...p, box: nextBox } : p,
        ),
      });
    }
    case BlockType.carousel: {
      const slides = options.carousel?.slides || [];
      return patchOption("carousel", options.carousel, {
        slides: slides.map((slide) =>
          slide.id === nextBox.id ? { ...slide, ...nextBox } : slide,
        ),
      });
    }
    default:
      return item;
  }
};

// 过滤掉子组件
const filterBoardBlocks = (blocks: Block.Item[]) => {
  let cIds: string[] = [];
  blocks.forEach((item) => {
    getLayoutBoxes(item).forEach((box) => {
      cIds = cIds.concat(
        getBoxBlockRels(box)
          .filter((w) => w.id !== item.id)
          .map((w) => w.id),
      );
    });
  });
  const boardBlocks = blocks.filter((item) => !cIds.includes(item.id));
  const fBlocks = filterHideGroupBlocks(blocks, boardBlocks);
  return fBlocks;
};

// 过滤掉分组影响的组件
const filterHideGroupBlocks = (
  allBlocks: Block.Item[],
  blocks: Block.Item[],
  excludeGroupIds?: string[],
) => {
  const excludeSet = new Set(excludeGroupIds || []);
  const hideGroups = allBlocks?.filter(
    (w) =>
      w.type === BlockType.group &&
      !w.options?.group?.expand &&
      !excludeSet.has(w.id),
  );
  const hideWIds = flatMap(
    hideGroups.map((g) =>
      getBoxBlockRels(g.options?.group?.box).map((w) => w.id),
    ),
  );
  return blocks?.filter((item) => !hideWIds.includes(item.id)) || [];
};

const isExpandedGroupBlock = (item: Block.Item): boolean => {
  return item.type === BlockType.group && !!item.options?.group?.expand;
};

const isGroupBlock = (item: Block.Item): boolean => {
  return item.type === BlockType.group;
};

const getLayoutBlocks = (blocks: Block.Item[], omitBlockTypes?: string[]) => {
  const layoutBlocks = blocks.filter((item) =>
    isLayoutBlock(item.type, omitBlockTypes),
  );
  return layoutBlocks;
};

const isLayoutBlock = (blockType: string, omitBlockTypes?: string[]) => {
  const layoutTypes: string[] = [
    BlockType.blockPanel,
    BlockType.mainPanel,
    BlockType.secondaryPanel,
    BlockType.primarySidebar,
    BlockType.statusBar,
    BlockType.menuBar,
    BlockType.functionPanel,
    BlockType.functionRender,
    BlockType.modal,
    BlockType.drawer,
    BlockType.message,
    BlockType.notification,
    BlockType.form,
    BlockType.tabs,
    BlockType.scene,
    BlockType.group,
    BlockType.splitter,
    BlockType.carousel,
  ];
  return layoutTypes
    .filter((type) => {
      if (omitBlockTypes && omitBlockTypes.includes(type)) {
        return false;
      }
      return true;
    })
    .includes(blockType);
};

// 将新组件绑定在布局组件上
const bindToLayoutBlocks = (blocks: Block.Item[], newBlockId: string) => {
  const layoutBlocks = getLayoutBlocks(blocks);
  for (const item of layoutBlocks) {
    const boxes = getLayoutBoxes(item);
    for (const box of boxes) {
      const newW = getBoxBlockRels(box).find((w) => w.id === "new");
      if (newW) {
        newW.id = newBlockId;
        return blocks;
      }
    }
  }

  return blocks;
};

const transferBox = (
  blocks: Block.Item[],
  childId: string,
  callback: (box: BlockOptions.ItemsBox) => BlockOptions.ItemsBox,
) => {
  return _transferBox(blocks, callback, childId, "child");
};

const transferBoxByBoxId = (
  blocks: Block.Item[],
  boxId: string,
  callback: (box: BlockOptions.ItemsBox) => BlockOptions.ItemsBox,
) => {
  return _transferBox(blocks, callback, boxId, "box");
};

// 查找box
const _transferBox = (
  blocks: Block.Item[],
  callback: (box: BlockOptions.ItemsBox) => BlockOptions.ItemsBox,
  id: string,
  idType: "child" | "box",
) => {
  const newBlocks = blocks.map((item) => {
    if (!isLayoutBlock(item.type)) {
      return item;
    }
    const boxes = getLayoutBoxes(item);
    const targetBox =
      idType === "child"
        ? boxes.find((box) => getBoxBlockRels(box).find((w) => w.id === id))
        : boxes.find((box) => box.id === id);
    if (!targetBox) {
      return item;
    }
    return setLayoutBox(item, callback(targetBox));
  });

  return newBlocks;
};

// 查找是否是当前容器的子组件
const isChildBlock = (
  blocks: Block.Item[],
  parent: Block.Item,
  childId: string,
): boolean => {
  const boxes = getLayoutBoxes(parent);
  if (boxes.some((box) => getBoxBlockRels(box).some((w) => w.id === childId))) {
    return true;
  }
  const childIds = flatMap(
    boxes.map((box) => getBoxBlockRels(box).map((w) => w.id)),
  );
  const boxBlocks = blocks.filter((w) => childIds.includes(w.id));
  const layoutBlocks = getLayoutBlocks(boxBlocks);
  if (isEmpty(layoutBlocks)) {
    return false;
  }
  return !!layoutBlocks.find((lBlock) => isChildBlock(blocks, lBlock, childId));
};

// 获取卡片zIndex
const getBlockZIndex = (
  blocks: Block.Item[],
  item: Block.Item,
  draggingBlockId: string,
) => {
  if (!draggingBlockId) {
    return "unset";
  }
  if (item.id === draggingBlockId) {
    return 3;
  }
  if (isChildBlock(blocks, item, draggingBlockId)) {
    return 2;
  }
  return "unset";
};

const getBoxBlocks = (blocks: Block.Item[], box: BlockOptions.ItemsBox) => {
  const wIds = uniq(getBoxBlockRels(box).map((w) => w.id || "") || []);
  return blocks.filter((item) => wIds.includes(item.id));
};

// 获取同级卡片（包括自己）
const getSameLevelBlocks = (blocks: Block.Item[], blockId: string) => {
  const layoutBlocks = getLayoutBlocks(blocks, [BlockType.group]);
  for (const item of layoutBlocks) {
    const boxes = getLayoutBoxes(item);
    const foundBox = boxes.find((box) =>
      getBoxBlockRels(box).some((w) => w.id === blockId),
    );
    if (foundBox) {
      return getBoxBlocks(blocks, foundBox);
    }
  }
  return filterBoardBlocks(blocks);
};

/**
 * 收集单个容器下的子组件 id - AgentCode
 */
const collectBoxChildrenIds = (
  items: Block.Item[],
  box: BlockOptions.ItemsBox,
  includeDirect: boolean,
) => {
  const bIds = getBoxBlockRels(box).map((w) => w.id);
  const ids: string[] = includeDirect ? [...bIds] : [];
  ids.push(...getAllChildrenBlockIds(items, bIds));
  return ids;
};

// 获取所有子组件id
const getAllChildrenBlockIds = (
  items: Block.Item[],
  blockIds: string[],
  hiddenChildren: boolean = false,
) => {
  const layoutItems = items.filter(
    (item) => isLayoutBlock(item.type) && blockIds.includes(item.id),
  );
  const ids: string[] = [];

  layoutItems.forEach((l) => {
    if (l.type === BlockType.group) {
      const box = l.options?.group?.box;
      if (box) {
        const includeDirect = hiddenChildren ? !l.options?.group?.expand : true;
        ids.push(...collectBoxChildrenIds(items, box, includeDirect));
      }
      return;
    }
    if (l.type === BlockType.tabs) {
      const tabs = l.options?.tabs;
      (tabs?.boxs || []).forEach((box) => {
        const includeDirect = hiddenChildren
          ? box.id !== tabs?.selectedBox
          : true;
        ids.push(...collectBoxChildrenIds(items, box, includeDirect));
      });
      return;
    }
    if (l.type === BlockType.scene) {
      const scene = l.options?.scene;
      (scene?.boxs || []).forEach((box) => {
        const includeDirect = hiddenChildren
          ? box.id !== scene?.selectedBox
          : true;
        ids.push(...collectBoxChildrenIds(items, box, includeDirect));
      });
      return;
    }
    if (l.type === BlockType.carousel) {
      const carousel = l.options?.carousel;
      const activeId = carousel?.selectedBox || carousel?.slides?.[0]?.id;
      (carousel?.slides || []).forEach((box) => {
        const includeDirect = hiddenChildren ? box.id !== activeId : true;
        ids.push(...collectBoxChildrenIds(items, box, includeDirect));
      });
      return;
    }
    getLayoutBoxes(l).forEach((box) => {
      ids.push(...collectBoxChildrenIds(items, box, !hiddenChildren));
    });
  });
  return uniq(ids);
};

// 获取第一个子组件隐藏但在展示中的父组件
const getDisplayParentBlockWhenChildrenAreHidden = (
  items: Block.Item[],
  childId: string,
) => {
  const layoutBlocks = items.filter((item) => isLayoutBlock(item.type));
  let cursor: Block.Item | undefined = layoutBlocks.find((w) =>
    isChildBlock(items, w, childId),
  );

  if (!cursor) {
    return null;
  }
  const parents: Block.Item[] = [cursor];
  while (cursor) {
    const node: Block.Item = cursor;
    cursor = layoutBlocks.find((w) => isChildBlock(items, w, node.id));
    if (cursor) {
      parents.push(cursor);
    }
  }
  return reverse(parents).find((p) => {
    if (p.type === BlockType.group && !p.options?.group?.expand) {
      return true;
    }
    if (p.type === BlockType.tabs) {
      const tabs = p.options?.tabs;
      const activeBox = tabs?.boxs?.find((b) => b.id === tabs.selectedBox);
      const aBlocks = items.filter((item) =>
        getBoxBlockRels(activeBox)
          .map((w) => w.id)
          ?.includes(item.id),
      );
      if (!aBlocks.find((w) => isChildBlock(items, w, childId))) {
        return true;
      }
    }
    if (p.type === BlockType.scene) {
      const scene = p.options?.scene;
      const activeBox = scene?.boxs?.find((b) => b.id === scene.selectedBox);
      const aBlocks = items.filter((item) =>
        getBoxBlockRels(activeBox)
          .map((w) => w.id)
          ?.includes(item.id),
      );
      if (!aBlocks.find((w) => isChildBlock(items, w, childId))) {
        return true;
      }
    }
    if (p.type === BlockType.carousel) {
      const carousel = p.options?.carousel;
      const activeId = carousel?.selectedBox || carousel?.slides?.[0]?.id;
      const activeBox = carousel?.slides?.find((b) => b.id === activeId);
      const aBlocks = items.filter((item) =>
        getBoxBlockRels(activeBox)
          .map((w) => w.id)
          ?.includes(item.id),
      );
      if (!aBlocks.find((w) => isChildBlock(items, w, childId))) {
        return true;
      }
    }
    return false;
  });
};

// 均分最小最大值范围
const avgSplit = (minValue: number, max: number, splitCount: number) => {
  const min = minValue < 10 ? 0 : minValue;
  if (splitCount <= 1) return [min, max];

  const result: number[] = [];
  const step = (max - min) / (splitCount - 1);

  for (let i = 0; i < splitCount; i++) {
    // 计算当前值并保留2位小数
    let value = Number((min + step * i).toFixed(2));

    // 确保第一个值是min，最后一个值是max
    if (i === 0) value = min;
    if (i === splitCount - 1) value = max;

    result.push(value);
  }

  return result;
};

// 通过展示颜色配置获取颜色
const getDisplayValueByValue = (
  displayValues: BlockOptions.DisplayValue[],
  value: number | string | undefined,
  matchLast?: boolean,
) => {
  const isVNum = typeof value === "number";
  const dValues = matchLast ? reverse(cloneDeep(displayValues)) : displayValues;
  const targetDisplayValues = dValues.filter((dValue) => {
    const cValue = isVNum ? Number(dValue.compareValue) : dValue.compareValue;
    if (dValue.operator === "equal") {
      return cValue === value;
    }
    if (dValue.operator === "notEqual") {
      return cValue !== value;
    }
    if (value === undefined || cValue === undefined) {
      return false;
    }
    const left = Number(value);
    const right = Number(cValue);
    if (Number.isNaN(right)) {
      return false;
    }
    if (dValue.operator === "largerThan") {
      return left > right;
    }
    if (dValue.operator === "lessThan") {
      return left < right;
    }
    if (dValue.operator === "largerThanEqual") {
      return left >= right;
    }
    if (dValue.operator === "lessThanEqual") {
      return left <= right;
    }
    if (dValue.operator === "contain") {
      return String(value).indexOf(String(cValue)) >= 0;
    }
    if (dValue.operator === "notContain") {
      return String(value).indexOf(String(cValue)) < 0;
    }
    return false;
  });
  const targetDValuesGroups = groupBy(targetDisplayValues, (v) => v.operator);
  const targetDisplayValue = head(targetDisplayValues);
  for (const operator of keysIn(targetDValuesGroups)) {
    const gDValues = targetDValuesGroups[operator];
    if (["largerThan", "largerThanEqual"].includes(operator)) {
      return maxBy(gDValues, (v) => Number(v.compareValue));
    } else if (["lessThan", "lessThanEqual"].includes(operator)) {
      return minBy(gDValues, (v) => Number(v.compareValue));
    } else if (["contain"].includes(operator)) {
      return maxBy(gDValues, (v) => String(v).length);
    }
  }
  if (!targetDisplayValue) {
    return displayValues.find((dValue) => dValue.operator === "default");
  } else {
    return targetDisplayValue;
  }
};

// 获取图表展示名称
const getChatMetricNamesDisplayValue = (
  chartDisplay: Block.ChartDisplay,
  fieldType: "tooltip" | "label" | "legend",
  value: string,
  metricNames: string[],
) => {
  let name = value;
  if (chartDisplay?.hideMetric) {
    const fields = chartDisplay.hideMetricFields;
    if (fields?.includes(fieldType)) {
      metricNames.forEach((mName) => {
        name = name.replaceAll(mName + "_", "");
      });
    }
  }
  return name;
};

// 获取不同serie的单位
const getSeriesUnit = (series: Query.DataSerie[]) => {
  const gSeries = groupBy(series, (serie) =>
    $.toKey(
      serie.unit,
      serie.enUnit,
      serie.precision,
      serie.autoCarryOverOfUnits,
      serie.valueConversion,
    ),
  );
  if (keysIn(gSeries).length === 1) {
    const serie = head(series);
    return {
      ...pick(serie, [
        "unit",
        "enUnit",
        "precision",
        "autoCarryOverOfUnits",
        "valueConversion",
      ]),
    };
  }
  return {};
};

// 自适应布局 计算子元素行列与大小
const getChildFixLayout = (
  itemsCount: number,
  parentSize: { width: number; height: number },
) => {
  const count = itemsCount;
  if (count > 0 && parentSize) {
    let row = 1;
    let col = 1;
    let width = 0;
    let height = 0;
    let ratio = 1;
    let widthIsLonger = true;
    let conW: number = parentSize?.width ? parentSize.width : 0;
    let conH: number = parentSize?.height ? parentSize.height : 0;

    conW = Number(conW?.toFixed(2));
    conH = Number(conH?.toFixed(2));
    if (conW && conW > conH) {
      ratio = (conW || 0) / (conH || 1);
      row = Math.ceil(Math.sqrt(count / ratio));
      col = Math.floor(row * ratio);
    } else {
      widthIsLonger = false;
      ratio = (conH || 0) / (conW || 1);
      col = Math.ceil(Math.sqrt(count / ratio));
      row = Math.floor(col * ratio);
    }

    row = count > 0 && row == 0 ? 1 : row;
    col = count > 0 && col == 0 ? 1 : col;

    // 算不准的时候会有空白行或空白列，需要删掉
    if (row * col > count) {
      if (widthIsLonger) {
        while ((row - 1) * col >= count) {
          row--;
        }
        while ((col - 1) * row >= count) {
          col--;
        }
      } else {
        while ((col - 1) * row >= count) {
          col--;
        }
        while ((row - 1) * col >= count) {
          row--;
        }
      }
    } else if (row * col < count) {
      // 算不准的时候列或行可能不够，需要加行或列
      if (widthIsLonger) {
        col++;
        while ((col + 1) * row < count) {
          col++;
        }
      } else {
        row++;
        while ((row + 1) * col < count) {
          row++;
        }
      }
    }

    if (col > 0) {
      width = (conW || 0) / col;
    }
    if (row > 0) {
      height = (conH || 0) / row;
    }
    return {
      width,
      height,

      row,
      col,
    };
  }
  return {
    width: 0,
    height: 0,
    row: 1,
    col: 1,
  };
};

const getExpressionMetricName = (
  expressionQuery: Block.Query,
  dataFrame: Query.FrameData,
) => {
  if (expressionQuery.type === "expression") {
    const eConfig = expressionQuery.expressionConfig;
    if (eConfig?.type === "math") {
      const fields = dataFrame.fields;
      let name = eConfig.mathValue || "";
      const vars = expression.getExpressionVars(name);
      vars.forEach((item) => {
        const field = fields.find((f) => f.queryRefId === item);
        const fName = field?.name;
        if (fName) {
          name = name.replaceAll(item, fName);
        }
      });
      return name;
    } else {
      return expressionQuery.refId || "";
    }
  }
  return "";
};

const BUILTIN_CHART_TYPES = new Set(
  [
    BlockType.heat,
    BlockType.radar,
    BlockType.line,
    BlockType.pie,
    BlockType.candlestick,
    BlockType.tree,
    BlockType.treemap,
    BlockType.sankey,
    BlockType.funnel,
    BlockType.pictorialBar,
    BlockType.themeRiver,
    BlockType.calendar,
    BlockType.table,
  ].map((bType) => String(bType)),
);

const NON_CHART_RELATE_TYPES = new Set(
  [
    BlockType.form,
    BlockType.filter,
    BlockType.timeFilter,
    BlockType.input,
    BlockType.select,
    BlockType.mulitSelect,
    BlockType.button,
    BlockType.switch,
    BlockType.checkbox,
    BlockType.radio,
    BlockType.slider,
    BlockType.rate,
    BlockType.datePicker,
    BlockType.autoComplete,
    BlockType.cascader,
    BlockType.colorPicker,
    BlockType.variable,
    BlockType.code,
    BlockType.terminal,
    BlockType.text,
    BlockType.markdown,
    BlockType.pic,
    BlockType.video,
    BlockType.group,
    BlockType.tabs,
    BlockType.carousel,
    BlockType.modal,
    BlockType.drawer,
    BlockType.think,
    BlockType.etlDag,
    BlockType.screenTask,
    BlockType.clock,
  ].map((bType) => String(bType)),
);

// 是否是图表类型卡片。插件把 category 注册为 chart 时同样按图表处理联动出参
const isChartBlock = (blockType: string) => {
  if (!blockType) {
    return false;
  }
  if (BUILTIN_CHART_TYPES.has(blockType)) {
    return true;
  }
  return getBlockType(blockType)?.category === "chart";
};

// 原生卡片中需要下方「数据/查询」区的类型（图表走 DataConfig；iframe/spider 走 CustomDataConfig）
const BUILTIN_DATA_CONFIG_TYPES = new Set(
  [
    ...BUILTIN_CHART_TYPES,
    BlockType.iframe,
    BlockType.spider,
    BlockType.filter,
    BlockType.timeFilter,
    BlockType.variable,
  ].map((bType) => String(bType)),
);

/**
 * 组件配置抽屉是否展示下方数据区。
 * - 插件：dataConfig === false 隐藏；有 render 自定义则展示；未声明时图表类(category=chart)展示，其余隐藏
 * - 原生：图表、iframe/spider、通用过滤器、时间过滤器、变量展示，其它隐藏
 */
const needsDataConfigPanel = (blockType?: string | null) => {
  if (!blockType) {
    return false;
  }
  const pluginDef = getBlockType(blockType);
  if (pluginDef) {
    if (pluginDef.dataConfig === false) {
      return false;
    }
    if (pluginDef.dataConfig && typeof pluginDef.dataConfig === "object") {
      return true;
    }
    return pluginDef.category === "chart";
  }
  return BUILTIN_DATA_CONFIG_TYPES.has(blockType);
};

// 联动入参是否按图表（维度/指标）处理。除类型白名单外，有指标查询的可视化卡片也走同一套
const isChartRelateTarget = (
  item?: Pick<Block.Item, "type" | "reqParams"> | null,
  fallbackType?: string,
) => {
  const type = item?.type || fallbackType || "";
  if (isChartBlock(type)) {
    return true;
  }
  const hasMetricQuery = (item?.reqParams?.queries || []).some(
    (q) => q.type === "query" && q.queryMode !== "table",
  );
  if (!hasMetricQuery || !type) {
    return false;
  }
  return !NON_CHART_RELATE_TYPES.has(type);
};

// 连接组件下拉选中的是 linkLine 目标。pipeline.in.blockId 可能还指向旧卡片
const resolveRelateTargetId = (
  fallbackBlockId?: string,
  pipelineBlockId?: string,
) => {
  return fallbackBlockId || pipelineBlockId || "";
};

// 是否是flow卡片
const isFlowBlock = (blockType: string) => {
  return [BlockType.think, BlockType.screenTask, BlockType.etlDag]
    .map((wType) => wType.valueOf())
    .includes(blockType);
};

// 取出 Flow 卡片上的流程配置
const getBlockFlow = (
  blockItem?: Pick<Block.Item, "type" | "options">,
): LogicFlow.Flow | undefined => {
  if (!blockItem?.type || !isFlowBlock(blockItem.type)) return undefined;
  if (blockItem.type === BlockType.etlDag) {
    return blockItem.options?.etlDag?.etlFlow;
  }
  if (blockItem.type === BlockType.screenTask) {
    return blockItem.options?.screenTask?.screenFlow;
  }
  if (blockItem.type === BlockType.think) {
    return blockItem.options?.think?.thinkFlow;
  }
  return undefined;
};

// 结束节点的输出变量。结束节点用 inParams 声明对外输出
const getFlowEndOutParams = (
  blockItem?: Pick<Block.Item, "type" | "options">,
): LogicFlow.InParam[] => {
  const flow = getBlockFlow(blockItem);
  const endNode = flow?.nodes?.find((node) => node.type === "end");
  return (endNode?.inParams || []).filter((param) => {
    return !!String(param?.name || "").trim();
  });
};

// 只保留结束节点声明过的输出变量，作为联动出参
const pickFlowEndOutputDimensions = (
  blockItem: Pick<Block.Item, "type" | "options">,
  outputs?: Record<string, unknown>,
) => {
  const named = toFlowOutputDimensions(outputs);
  const dims: Record<string, string> = {};
  getFlowEndOutParams(blockItem).forEach((param) => {
    const name = String(param.name || "").trim();
    if (!name) return;
    dims[name] = named[name] ?? "";
  });
  return dims;
};

// 把结束节点运行结果收成联动出参。值统一成字符串，对象按 JSON 传出
const toFlowOutputDimensions = (outputs?: Record<string, unknown>) => {
  const dims: Record<string, string> = {};
  Object.entries(outputs || {}).forEach(([key, value]) => {
    const name = String(key || "").trim();
    if (!name) return;
    if (value === undefined || value === null) {
      dims[name] = "";
      return;
    }
    if (typeof value === "string") {
      dims[name] = value;
      return;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      dims[name] = String(value);
      return;
    }
    try {
      dims[name] = JSON.stringify(value);
    } catch {
      dims[name] = String(value);
    }
  });
  return dims;
};

// 图表维度占位，不能当作联动变量名
const isCustomFlowRelateVarName = (name?: string) => {
  const text = String(name || "").trim();
  if (!text || text === "none") return false;
  if (text.startsWith("[") && text.endsWith("]")) return false;
  return true;
};

// 联动到 Flow 时，用出参键生成默认可编辑的变量名
const suggestFlowRelateVarName = (outDimension?: string) => {
  const raw = String(outDimension || "").trim();
  if (raw === "[value]") return "value";
  if (isCustomFlowRelateVarName(raw)) return raw;
  return "value";
};

// 把打到 Flow 卡片上的联动线收成开始节点可引用的输入
const buildFlowRelateInputs = (
  events?: Array<{
    params?: {
      mValue?: unknown;
      dimensions?: Array<{ dsColId?: string; value?: unknown }>;
    };
    pipeLines?: Block.Pipeline[];
  }>,
) => {
  const result: Record<string, unknown> = {};
  (events || []).forEach((item) => {
    const params = item?.params;
    if (!params) return;
    item.pipeLines?.forEach((line) => {
      const lineIn = line?.in;
      const lineOut = line?.out;
      if (!lineIn || !lineOut) return;
      let value: unknown;
      if (lineOut.dimension === "[value]") {
        value = params.mValue;
      } else {
        const dimension = params.dimensions?.find(
          (d) => d.dsColId === lineOut.dimension,
        );
        value = dimension?.value;
      }
      const storedName = String(lineIn.dimension || "").trim();
      const key = isCustomFlowRelateVarName(storedName)
        ? storedName
        : suggestFlowRelateVarName(lineOut.dimension);
      if (!key) return;
      result[key] = value;
    });
  });
  return Object.keys(result).length > 0 ? result : undefined;
};

// 代码、终端：联动入参是变量名，运行结果按字段送出
const isScriptRelateBlock = (blockType?: string) => {
  return blockType === BlockType.code || blockType === BlockType.terminal;
};

// 是否是触发类卡片
const isTriggerBlock = (blockType: string) => {
  return [
    BlockType.button,
    BlockType.switch,
    BlockType.pic,
    BlockType.input,
    BlockType.select,
    BlockType.mulitSelect,
    BlockType.radio,
    BlockType.checkbox,
    BlockType.slider,
    BlockType.datePicker,
    BlockType.colorPicker,
    BlockType.cascader,
    BlockType.autoComplete,
    BlockType.rate,
    BlockType.filter,
    BlockType.timeFilter,
    BlockType.clock,
  ]
    .map((wType) => wType.valueOf())
    .includes(blockType);
};

// 是否是弹框类卡片
const isModalBlock = (blockType: string) => {
  return [
    BlockType.modal,
    BlockType.drawer,
    BlockType.message,
    BlockType.notification,
  ]
    .map((wType) => wType.valueOf())
    .includes(blockType);
};

// 是否是插件类卡片
const isPluginBlock = (blockType: string) => {
  return [
    BlockType.mainPanel,
    BlockType.secondaryPanel,
    BlockType.primarySidebar,
    BlockType.statusBar,
    BlockType.menuBar,
    BlockType.functionPanel,
    BlockType.functionRender,
  ]
    .map((wType) => wType.valueOf())
    .includes(blockType);
};

// 时间过滤器是否已经通过过滤事件连到这张卡片
const blockTargetsByTimeFilter = (source: Block.Item, targetId: string) => {
  if (source?.type !== BlockType.timeFilter || !targetId) {
    return false;
  }
  const linkIds = new Set(
    (source.actions || [])
      .filter(
        (action) =>
          action.enable !== false &&
          action.actionId === "filter" &&
          !action.validError,
      )
      .flatMap((action) => action.relate?.linkLineIds || []),
  );
  if (!linkIds.size) {
    return false;
  }
  return (source.lines || []).some(
    (line) =>
      !!line.linkLineId &&
      linkIds.has(line.linkLineId) &&
      line.in?.blockId === targetId,
  );
};

// 目标卡片的查询时间。连上时间过滤器后不再使用全局时间
const resolveTimeFilterQuery = (
  blocks: Block.Item[] | undefined,
  targetId: string,
  events?: EventAction.EventItem[],
): { startTime: string; endTime: string; relativeTime: string } | null => {
  const source = (blocks || [])
    .filter((item) => blockTargetsByTimeFilter(item, targetId))
    .slice(-1)[0];
  if (!source) {
    return null;
  }
  const event = (events || [])
    .slice()
    .reverse()
    .find(
      (item) =>
        item.type === "filter" &&
        item.fromBlockId === source.id &&
        item.toBlockId === targetId,
    );
  const eventRelative = String(event?.params?.relativeTime || "");
  const eventStart = String(event?.params?.startTime || "");
  const eventEnd = String(event?.params?.endTime || "");
  if (eventRelative) {
    const range = timeUtil.parseShortcutValue(eventRelative);
    if (range) {
      return {
        startTime: range[0],
        endTime: range[1],
        relativeTime: eventRelative,
      };
    }
  }
  if (eventStart && eventEnd) {
    return { startTime: eventStart, endTime: eventEnd, relativeTime: "" };
  }
  const conf = source.options?.timeFilter;
  const relative = String(conf?.relativeTime || "");
  if (relative) {
    const range = timeUtil.parseShortcutValue(relative);
    if (range) {
      return {
        startTime: range[0],
        endTime: range[1],
        relativeTime: relative,
      };
    }
  }
  if (conf?.startTime && conf?.endTime) {
    return {
      startTime: conf.startTime,
      endTime: conf.endTime,
      relativeTime: "",
    };
  }
  const fallback = timeUtil.parseShortcutValue("-1h");
  if (!fallback) {
    return null;
  }
  return {
    startTime: fallback[0],
    endTime: fallback[1],
    relativeTime: "-1h",
  };
};

const cloneBlocksForImport = (
  sourceBlocks: Block.Item[],
  targetBoardId: string,
) => {
  const sourceIds = uniq(
    sourceBlocks.map((item) => item.id).filter((item) => !!item),
  );
  const idMap = sourceIds.reduce<Record<string, string>>((result, blockId) => {
    result[blockId] = basic.uuid();
    return result;
  }, {});
  const replaceValue = (value: unknown): unknown => {
    if (typeof value === "string") {
      return idMap[value] || value;
    }
    if (Array.isArray(value)) {
      return value.map((item) => replaceValue(item));
    }
    if (value && typeof value === "object") {
      const entries = Object.entries(value).map(([key, entryValue]) => [
        key,
        replaceValue(entryValue),
      ]);
      return Object.fromEntries(entries);
    }
    return value;
  };
  const blocks = sourceBlocks.map((item) => {
    const cloned = replaceValue(cloneDeep(item)) as Block.Item;
    return {
      ...cloned,
      id: idMap[item.id] || item.id,
      boardId: targetBoardId,
    };
  });
  const rootBlockIds = filterBoardBlocks(sourceBlocks).map(
    (item) => idMap[item.id] || item.id,
  );
  return {
    blocks,
    idMap,
    rootBlockIds,
  };
};

const GROUP_HEADER_ROWS = 5;
const GROUP_COLLAPSED_ROWS =
  DEFAULT_BLOCK_SIZE[BlockType.group]?.minH ?? GROUP_HEADER_ROWS;
const GROUP_MIN_EXPANDED_ROWS = DEFAULT_BLOCK_SIZE[BlockType.group]?.h ?? 32;

const getDefaultGroupHeaderStyle = (): BlockOptions.Group["headerStyle"] => ({
  bgColor: undefined,
  radius: { all: 0 },
  border: [
    {
      id: basic.uuid(),
      position: "all",
      width: 0,
      color: "#e8e8e8",
    },
  ],
});

const applyFrameStyle = (
  style: CSSProperties,
  frame?: {
    bgColor?: string;
    radius?: Block.FrameBorderRadius;
    border?: Block.FrameBorder[];
  },
) => {
  if (!frame) {
    return style;
  }
  if (frame.bgColor) {
    style.backgroundColor = frame.bgColor;
  }
  if (frame.radius) {
    const radius = fatStyle.getRadiuValues(frame.radius, 0);
    style.borderTopLeftRadius = radius.topLeft;
    style.borderTopRightRadius = radius.topRight;
    style.borderBottomLeftRadius = radius.bottomLeft;
    style.borderBottomRightRadius = radius.bottomRight;
  }
  const frameBorders = frame.border;
  if (frameBorders && frameBorders.length > 0) {
    const border = fatStyle.getBorderValues(frameBorders, {
      id: "default",
      position: "all",
      width: 0,
      color: "#e8e8e8",
    });
    style.borderLeft = toBorderSide(border.left);
    style.borderTop = toBorderSide(border.top);
    style.borderRight = toBorderSide(border.right);
    style.borderBottom = toBorderSide(border.bottom);
  }
  return style;
};

const getGroupHeaderRows = () => GROUP_HEADER_ROWS;

const getHeaderStyle = (item: Block.Item) => {
  const headerStyle =
    item.options?.group?.headerStyle || getDefaultGroupHeaderStyle();
  return applyFrameStyle({}, headerStyle);
};

const calcGroupContentRows = (
  blocks: Block.Item[],
  box?: BlockOptions.ItemsBox,
) => {
  if (!box?.blocks?.length) {
    return 1;
  }
  const childBlocks = getBoxBlocks(blocks, box);
  let maxRow = 1;
  childBlocks.forEach((child) => {
    const bottom = Number(child.layout?.y || 0) + Number(child.layout?.h || 1);
    if (bottom > maxRow) {
      maxRow = bottom;
    }
  });
  return maxRow;
};

const calcGroupTotalHeight = (expand: boolean, contentRows: number) => {
  if (!expand) {
    return Math.max(GROUP_HEADER_ROWS, GROUP_COLLAPSED_ROWS);
  }
  const contentBasedHeight = GROUP_HEADER_ROWS + contentRows;
  return Math.max(GROUP_MIN_EXPANDED_ROWS, contentBasedHeight);
};

const saveGroupExpandedHeight = (
  posH?: number,
  existing?: number,
): number | undefined => {
  const h = Number(posH);
  if (Number.isFinite(h) && h > GROUP_HEADER_ROWS) {
    return h;
  }
  return existing;
};

const resolveGroupExpandedHeight = (
  contentRows: number,
  savedExpandedH?: number,
) => {
  const calculatedH = calcGroupTotalHeight(true, contentRows);
  const savedH = Number(savedExpandedH);
  if (Number.isFinite(savedH) && savedH >= calculatedH) {
    return savedH;
  }
  return calculatedH;
};

const applyGroupHeightShift = (
  blocks: Block.Item[],
  groupItem: Block.Item,
  prevH: number,
  nextH: number,
) => {
  const pushDelta = nextH - prevH;
  if (pushDelta === 0) {
    return [];
  }
  const groupY = Number(groupItem.layout?.y || 0);
  const groupBottom = groupY + prevH;
  const groupChildIds = new Set(getAllChildrenBlockIds(blocks, [groupItem.id]));
  groupChildIds.add(groupItem.id);
  const sameLevelIds = new Set(
    getSameLevelBlocks(blocks, groupItem.id).map((w) => w.id),
  );
  const shifted: Block.Item[] = [];
  blocks.forEach((w) => {
    if (groupChildIds.has(w.id) || !sameLevelIds.has(w.id)) {
      return;
    }
    const currentY = Number(w.layout?.y);
    let nextY: number | undefined;
    if (pushDelta > 0) {
      if (currentY >= groupBottom) {
        nextY = currentY + pushDelta;
      }
    } else if (currentY >= groupY + nextH) {
      nextY = Math.max(groupY + nextH, currentY + pushDelta);
    }
    if (
      nextY !== undefined &&
      nextY !== currentY &&
      Number.isFinite(nextY) &&
      nextY >= 0
    ) {
      shifted.push({
        ...w,
        layout: { ...w.layout, y: nextY },
      });
    }
  });
  return shifted;
};

/** 按 GridStack 同步顺序排序：折叠时先缩分组再移下方卡片，展开时先移下方卡片再拉高分组 */
const sortBlocksForGridSync = (
  blocks: Block.Item[],
  prevBlocks?: Block.Item[],
) => {
  const prevById = new Map((prevBlocks || []).map((w) => [w.id, w]));
  let groupShrinking = false;
  let groupGrowing = false;
  blocks.forEach((w) => {
    if (!isGroupBlock(w)) {
      return;
    }
    const prev = prevById.get(w.id);
    if (!prev) {
      return;
    }
    const prevH = Number(prev.layout?.h ?? 0);
    const nextH = Number(w.layout?.h ?? 0);
    if (Number.isFinite(prevH) && Number.isFinite(nextH)) {
      if (nextH < prevH) {
        groupShrinking = true;
      }
      if (nextH > prevH) {
        groupGrowing = true;
      }
    }
  });
  const compareY = (a: Block.Item, b: Block.Item) =>
    (a.layout?.y ?? 0) - (b.layout?.y ?? 0);
  const list = [...blocks];
  if (groupShrinking && !groupGrowing) {
    return list.sort((a, b) => {
      const aIsGroup = isGroupBlock(a) ? 0 : 1;
      const bIsGroup = isGroupBlock(b) ? 0 : 1;
      if (aIsGroup !== bIsGroup) {
        return aIsGroup - bIsGroup;
      }
      return compareY(a, b);
    });
  }
  if (groupGrowing && !groupShrinking) {
    return list.sort((a, b) => {
      const aIsGroup = isGroupBlock(a) ? 1 : 0;
      const bIsGroup = isGroupBlock(b) ? 1 : 0;
      if (aIsGroup !== bIsGroup) {
        return aIsGroup - bIsGroup;
      }
      return compareY(a, b);
    });
  }
  return list.sort(compareY);
};

export default {
  createNewBlock,
  getPanelStyle,
  migratePanelOptions,
  withLegacyCommonOptions,
  getQueryOrderName,
  getQueryFuncNameByFunc,
  makeQueryRepParams,
  makeEventFuncs,
  getDefaultBlockConf,
  filterBoardBlocks,
  bindToLayoutBlocks,
  isLayoutBlock,
  transferBox,
  getBlockZIndex,
  getSameLevelBlocks,
  isChildBlock,
  filterHideGroupBlocks,
  isExpandedGroupBlock,
  isGroupBlock,
  getAllChildrenBlockIds,
  getDisplayParentBlockWhenChildrenAreHidden,
  getGroupHeaderRows,
  getHeaderStyle,
  getDefaultGroupHeaderStyle,
  calcGroupContentRows,
  calcGroupTotalHeight,
  saveGroupExpandedHeight,
  resolveGroupExpandedHeight,
  applyGroupHeightShift,
  sortBlocksForGridSync,
  avgSplit,
  getDisplayValueByValue,
  getChatMetricNamesDisplayValue,
  getSeriesUnit,
  getChildFixLayout,
  getExpressionMetricName,
  isChartBlock,
  isChartRelateTarget,
  needsDataConfigPanel,
  isScriptRelateBlock,
  isTriggerBlock,
  resolveRelateTargetId,
  isFlowBlock,
  getBlockFlow,
  getFlowEndOutParams,
  pickFlowEndOutputDimensions,
  toFlowOutputDimensions,
  isCustomFlowRelateVarName,
  suggestFlowRelateVarName,
  buildFlowRelateInputs,
  TIME_FILTER_DIMENSION,
  TIME_QUERY_START,
  TIME_QUERY_END,
  TIME_QUERY_RELATIVE,
  resolveTimeFilterQuery,
  isModalBlock,
  isPluginBlock,
  cloneBlocksForImport,
  transferBoxByBoxId,
  getBoxBlocks,
};
