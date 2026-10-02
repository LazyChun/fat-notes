// 图形绘制声明
namespace Draw {
  export interface TrendSerie extends Query.DataSerie {
    // 线的颜色
    color?: string;
    // 线的类型  default smooth step
    lineType?: string;
    // 线的宽度
    lineWidth?: number;
    // 图表类型 line area bar dot
    graphType?: string;
    // 图表主题
    graphTheme?: string;
    // 面积图面积色值
    fillColor?: string;
    // 面积图面积色值
    fillAlpha?: number;
  }

  // 占比
  export interface RatioSerie extends Query.DataSerie {
    // 分片的颜色
    color?: string;
    // 当前值
    value?: number;
  }

  type HeatValue = [x: number, y: number, value: number | string | undefined];

  // 热力图
  export interface HeatSerie extends Query.DataSerie {
    yIndex: number;
    value: HeatValue[];
  }

  // 排行
  export interface RankSerie extends Query.DataSerie {
    value?: number;
    // 背景颜色
    color?: string;
    // 文字颜色
    fontColor?: string;
    // 指标名
    metricName?: string;
  }

  // 蜂窝图
  export interface HoneySerie extends Query.DataSerie {
    // 蜂窝颜色
    color?: string;
    // 当前值
    value?: number;
    // 指标名
    metricName?: string;
  }

  // 蜂窝单项
  export interface HoneyCell {
    id: string;
    // 蜂窝单项名称
    name: string;
    // 激活的放在第一个
    series: HoneySerie[];
    // 当前染色的serieId
    activeSerieId: string;
    // 值索引
    valueIndex: number;
    // 维度唯一值
    dimKey: string;
    value: number;
    color: string;
    metricNames: string[];
  }

  // 仪表
  export interface DialSerie extends Query.DataSerie {
    // 仪表颜色
    color?: string;
    // 文字颜色
    fontColor?: string;
    // 当前值
    value?: number;
    // 指标名
    metricName?: string;
  }

  // 雷达
  export interface RadarSerie extends Query.DataSerie {
    // 当前值
    value?: number;
    metricName?: string;
    time?: string;
    queryType: string;
  }

  // 雷达线
  export interface RadarLine {
    id: string;
    name: string;
    color: string;
    series: RadarSerie[];
    metricNames?: string[];
  }

  // 折线图单条曲线
  export interface LineSerie extends Query.DataSerie {
    // 曲线颜色
    color?: string;
    // 按时间列对齐的数值
    values?: (number | null)[];
  }

  // 折线图数据
  export interface LineData {
    // x轴值 时间或行序号
    timeValues: (string | number)[];
    // 是否为时间轴
    isTime: boolean;
    // 折线集合
    series: LineSerie[];
    // 共用单位（所有折线单位一致时）
    unit?: string;
    // 共用精度
    precision?: number;
  }

  // K线图单根蜡烛数据 [open, close, low, high]
  export type CandlestickValue = (number | null)[];

  export interface CandlestickData {
    timeValues: (string | number)[];
    candles: CandlestickValue[];
    openMetricName?: string;
    closeMetricName?: string;
    lowMetricName?: string;
    highMetricName?: string;
    unit?: string;
    precision?: number;
    queryValues?: Record<string, (number | null)[]>;
  }

  // 数值
  export interface NumberSerie extends Query.DataSerie {
    // 当前值
    value?: number;
    // 仪表颜色
    color?: string;
    // 文字颜色
    fontColor?: string;
    metricName?: string;
  }

  export type TableValue = number | string | undefined | null | Query.Value;

  export type TableRow = { [key: string]: TableValue; key: string };

  // Table列信息
  export interface TableColInfo extends Query.DataSerie {
    colType: "metric" | "dimension" | "time" | "other" | string;
    // 当类型为other时，dimensionInfo有值
    dimensionInfo?: Query.FieldDimension;
    field?: Query.Field;
  }

  export interface TrendUSeriesItem extends uPlot.Series, TrendSerie {}

  // 图例统计键：与图例 displayValue 配置约定的键空间
  export type LegendStatKey = "first" | "last" | "min" | "max" | "avg" | "sum";

  // 统计展示文本（已按单位/精度格式化）
  export type LegendStatTexts = Partial<Record<LegendStatKey, string>>;

  // 统计原始数值（未格式化，供比较）
  export type LegendStatValues = Partial<Record<LegendStatKey, number>>;

  // 趋势图图例行：一条曲线一行
  export interface LegendRow {
    id: string;
    // 系列名
    title: string;
    // 曲线颜色
    stroke: string;
    // 点亮状态：点亮的系列才会绘制
    lit: boolean;
    // 统计文本
    stats: LegendStatTexts;
    // 统计原始值
    raw: LegendStatValues;
  }

  // 节点锚点
  export interface FlowDot {
    id: string;
    position: "left" | "top" | "right" | "bottom" | string;
    refId?: string;
    refType?: string;
    size: number;
    shape: "circle" | "square" | string;
    color: string;
    hoverSize: number;
    hoverShape: "circle" | "square" | string;
    hoverColor: string;
    // 是否可添加卡片
    addable: boolean;
    dotType: "from" | "to" | string;
  }

  // 流程图节点
  export interface FlowNode {
    id: string;
    // 节点坐标
    x: number;
    y: number;
    // 节点宽度
    w: number;
    // 节点高度
    h: number;
    // 节点类型
    type: string;
    // 名称
    name: string;
    // 图标
    icon?: React.ReactNode;
    // 主题色
    color?: string;
    dots: FlowDot[];
    // 可删除
    deletable?: boolean;
    // 隐藏节点标题栏
    hideTitle?: boolean;
    refreshFlag?: string;
    // 运行结果
    runResult?: any;
  }

  // 流程图线
  export interface FlowEdge {
    id: string;
    // 起始节点
    fromId: string;
    // 结束节点
    toId: string;
    // 起始节点出发点id
    startDotId: string;
    // 结束节点结束点id
    endDotId: string;
    // hover时线的颜色
    hoverColor?: string;
    // 可删除
    deletable?: boolean;
  }
}
