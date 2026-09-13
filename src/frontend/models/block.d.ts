/*
 * @Author: lazychun
 * @Date: 2026-09-13 23:33:31
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 01:57:11
 */
namespace Block {
  export interface Instance extends FatNode.Node {
    id: string;
    layout: Layout;
    type: string;
    title?: string;
    showTitle?: boolean;
    boardId: string;
    // 公共配置
    commonOptions: CommonOptions;
    // 卡片私有配置
    options: BlockOptions.Instance;
    // 动作列表
    actions?: Action[];
    // 控制传输线
    lines?: Pipeline[];
    // 连接线
    linkLines?: LinkLine[];
    // AI标记 (告诉ai一些功能)
    aiMarks?: AiMarks;
    createTime?: string;
    lastUpdatedTime?: string;
  }

  export interface AiMarks {
    // 标签id
    tags?: string[];
    // 功能描述
    description?: string;
  }

  export interface Action {
    id: string;
    // 父动作id
    parentId?: string;
    // 动作类型
    type: "system" | "custom" | string;
    // 动作id  如 filter-过滤  linkTo-跳转等 drill-下钻 update-更新配置properties delete-删除数据 relate-联动
    actionId: string;
    // 动作名称
    name: string;
    // 是否启用 默认为true
    enable: boolean;
    // 配置校验错误信息  为空时校验成功
    validError?: string;
    // 事件触发方式
    trigger?: string;
    // 跳转配置
    link?: LinkPayload;
    // 下钻配置
    drill?: DrillPayload;
    // 删除配置
    delete?: DeletePayload;
    // 更新配置
    update?: UpdatePayload;
    // 关联配置
    relate?: RelatePayload;
  }

  // 跳转配置
  export interface LinkPayload {
    // 跳转类型 url-自定义url链接  menu-跳转到自己的菜单
    type?: "url" | "menu" | string;
    //菜单id
    menuId?: string;
    // 链接地址 type为url时特有
    url?: string;
    urlParams?: ActionUrlDimensionParam[];
    // 页面展示方式
    displayWay?:
      | "inBrowser"
      | "newPage"
      | "currentPage"
      | "drawer"
      | "modal"
      | string;
  }

  export interface ActionUrlDimensionParam {
    // dsColId
    dimensionId: string;
    // url参数显示值
    label: string;
  }

  export interface Layout {
    x?: number;
    y?: number;
    w?: number;
    h?: number;
  }

  // 下钻配置
  export interface DrillPayload {
    // 可钻取的维度
    dimensions: string[];
  }

  // 联动配置
  export interface RelatePayload {
    // 连接线 id集合
    linkLineIds: string[];
  }

  // 更新配置说明  比如说添加y轴标记线，x轴标记线等
  export interface UpdatePayload {}

  // 删除配置 比如说是否有弹框确认等
  export interface DeletePayload {}

  // 控制管线  传输信息和控制信号
  export interface Pipeline {
    // 自身id
    id: string;
    // 事件id
    actionId: string;
    // 控制线id
    linkLineId: string;
    // 发出点
    out: FatNode.Out;
    // 输入点
    in: FatNode.In;
  }

  // 显示连接线,A卡片到B卡片 只能有一条
  export interface LinkLine {
    // 自身id
    id: string;
    // 起始卡片id
    fromId: string;
    // 其实出发点锚点
    fromAnchor: "top" | "left" | "right" | "bottom" | string;
    // 结束卡片id
    toId: string;
    // 结束点锚点
    toAnchor: "top" | "left" | "right" | "bottom" | string;
  }

  export interface CommonOptions {
    // 卡片背景颜色
    bgColor?: string;
    // 标题位置
    titleAlign?: "left" | "center" | "right";
    // 标题颜色
    titleColor?: string;
    // 标题加粗
    titleBold?: boolean;
    // 标题italic
    titleItalic?: boolean;
    // 标题高亮配置
    titleHighLight?: UI.HighLightText[];
    // 图表主题
    theme?: string;
    showShadow?: boolean;
    shadow?: string;
    radius?: FrameBorderRadius;
    border?: FrameBorder[];
    padding?: FramePadding;
    // 隐藏关联标签
    hideRelateLabel?: boolean;
    // 展示属性
    chartDisplay?: ChartDisplay;
    // 数据展示配置
    queryFormats?: QueryFormat[];
  }

  export interface FrameBorder {
    id: string;
    color?: string;
    width?: number;
    position: "all" | "left" | "right" | "top" | "bottom";
  }

  export interface FrameBorderRadius {
    all?: number;
    topLeft?: number;
    topRight?: number;
    bottomLeft?: number;
    bottomRight?: number;
  }

  export interface FramePadding {
    all?: number;
    top?: number;
    left?: number;
    right?: number;
    bottom?: number;
  }

  // 图表展示通用配置
  export interface ChartDisplay {
    // 是否隐藏指标名称
    hideMetric?: boolean;
    // 隐藏指标的区域  值有 tooltip-提示 label-标识 legend-图例 等
    hideMetricFields?: string[];
  }

  // 查询数据展示格式
  export interface QueryFormat {
    queryId: string;
    // 指标展示小数位数  如果没配置，展示默认指标位数  10000进位等 默认开启
    precision?: number;
    // 数字转换
    conversion?: boolean;
    // 自定义单位
    customUnit?: string;
    // 英文单位
    enUnit?: boolean;
    // 单位是否开启自动进位
    autoCarryOverOfUnits?: boolean;
    // 查询别名
    queryAlias?: string;
    // 指标别名
    metricAlias?: string;
    // 维度别名
    dimensionAliases?: DimensionAlias[];
  }

  // 维度别名
  export interface DimensionAlias {
    dimensionId: string;
    alias?: string;
  }

  export type DbType = "fatSql" | "mysql" | string;

  export interface Filter {
    id: string;
    // 过滤关键字
    keyword?: string;
    // 过滤操作符号
    operator?: string;
    // 过滤值
    value?: string;
  }
}
