/*
 * @Author: lazychun
 * @Date: 2026-09-13 23:33:31
 * @Last Modified by: zhangchun
 * @Last Modified time: 2026-09-16 02:29:13
 */
namespace Block {
  export type Item = Instance;

  // 组件类型枚举
  export type BlockType = import("enums").BlockType;
  // 事件标签类型 trigger-触发事件 receive-接收事件
  export type HideEventTagType = "trigger" | "receive";
  export interface Instance extends FatNode.Node {
    id: string;
    layout: Layout;
    type: string;
    title?: string;
    // 默认标题
    defaultTitle?: string;
    showTitle?: boolean;
    boardId: string;
    // 查询配置
    reqParams: ReqParams;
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
    // 切换场景页面配置
    switchScene?: SwitchScenePayload;
  }

  // 切换场景页面配置
  export interface SwitchScenePayload {
    // 目标场景组件id
    sceneBlockId?: string;
    // 目标页面boxId
    boxId?: string;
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

  export type Position = Layout;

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
    // 指标展示小数位数  如果没配置，展示默认指标位数  10000进位等 默认开启
    precision?: number;
    // 开启数值转换 开启后 10000 -> 1万
    numberConversion?: boolean;
    // 浮层配置
    tooltip?: ChartTooltip;
    // 图表图例配置
    legend?: Legend;
    // 视觉映射图例
    vLegend?: VisualMapLegend;
    // 图表主题  颜色系统 经典-classic 冷峻-cold 热烈-hot
    graphTheme?: string;
    // 是否展示子组件个数
    showCount?: boolean;
    // 染色项
    coloration?: string;
    // 图表单项排序 none-无排序 asc-值由小到大  desc-值由大到小
    chartSort?: string;
    // 隐藏关联标签
    hideRelateLabel?: boolean;
    // 隐藏指定类型的事件标签 trigger-触发事件 receive-接收事件
    hideEventTags?: HideEventTagType[];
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
    valueConversion?: boolean;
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

  export interface Query {
    id: string;
    // 查询引用标识 A,B,C
    refId: string;
    type: "query" | "expression" | string;
    // 查询模式 metric-指标(默认) table-数据表查询 在type为query时有效
    queryMode: "metric" | "table" | "none" | string;
    // 是否显示
    show: boolean;
    // 数据源 如果值为expression,则为表达式 其他情况下为数据源id
    dbSource?: string;
    // 数据项配置
    dataConfig?: DataConfig;
    // 数据表查询配置 仅 queryMode === "table" 时使用
    tableConfig?: TableConfig;
    // 表达式配置
    expressionConfig?: ExpressionConfig;
  }

  // 数据项配置
  export interface DataConfig {
    // 数据源项
    dsTableId: string;
    // 分组 为dsTable的维度列id
    groups?: string[];
    // 过滤条件
    filters: Filter[];
    // 数据处理函数
    funcs: DataFunction[];
    // 最小间隔
    interval?: number;
    // 最小间隔单位
    intervalUnit?: string;
    // 查询类型
    queryType: "range" | "instant" | string;
  }

  // 数据表查询配置
  export interface TableConfig {
    // 名称项（x轴）列 dsColumnId
    nameColId?: string;
    // 值项列 dsColumnId 当 valueAgg=count 时可为空
    valueColId?: string;
    // 值项聚合方式 none-无(仅数值列) count sum avg min max
    valueAgg?: TableValueAgg;
    // 分组列 dsColumnId 列表
    groups?: string[];
    // 过滤条件 复用 Filter 结构
    filters?: Filter[];
    // 排序
    orderBy?: TableOrderBy[];
    // 限制返回条数
    limit?: number;
  }

  // 数据表查询排序项
  export interface TableOrderBy {
    id: string;
    // 排序列 dsColumnId
    colId: string;
    // 排序方向
    direction: "asc" | "desc" | string;
  }

  export interface DataFunction {
    id: string;
    //  函数id  比如说ln log 等
    funcId: string;
    // 函数类型 聚合函数 range函数等
    type:
      | "aggregate"
      | "range"
      | "instant"
      | "binary"
      | "trigonometric"
      | "time"
      | string;
    // 函数值
    value?: string;
    // 当前维度列表类型 all - 全部可选维度  custom-自定义  none-无维度
    dimensionsType?: "all" | "custom" | "none" | string;
    // 函数维度  topK等函数要用 数据源的columnId
    dimensions?: FuncLabel[];
    // 其他值 JSON格式化值 用建值对区分功能 如 {range:133} 代表范围值133
    otherValues?: object;
  }

  export interface FuncLabel {
    id: string;
    dsColumnId?: string;
  }

  export interface FuncLabelPlus extends FuncLabel {
    queryId?: string;
  }

  // 表达式配置
  export interface ExpressionConfig {
    // 表达式类型 math-数学 condition-条件
    type: "math" | "condition" | string;
    // 数值表达式值 type为math时必填
    mathValue?: string;
    // 条件表达式
    conditionsValue?: ExpressionCondition[];
  }

  // 条件表达式值 type为condition时必填
  export interface ExpressionCondition {
    id: string;
    // 所有条件
    items: ExpressionConditionItem[];
    // 如果trueValue falseValue不填，此过滤条件忽略
    // 符合条件后展示值 默认为1
    trueValue?: string;
    // 数据聚合方式 当value为 A B 等数据项时展示 默认为avg
    trueValueAggregation?: string;
    // 不符合条件的展示值 如果不填，展示原值
    falseValue?: string;
    // 数据聚合方式 当value为 A B 等数据项时展示 默认为avg
    falseValueAggregation?: string;
  }

  export interface ExpressionConditionItem {
    id: string;
    // and-且 or-或  第一个when 当
    relation: string;
    // 查询id 不能是自己，不能循环引用
    queryId: string;
    // 聚合方式 "value"
    aggregation: string;
    // 比较操作符 >= = 等
    operator: string;
    // 比较值
    compareValue?: string;
  }

  // 查询配置
  export interface ReqParams {
    queries: Query[];
    // 最大数据量
    maxDataLimit?: number;
    // 最小间隔
    interval?: number;
    // 最小间隔单位
    intervalUnit?: string;
  }

  export interface FlowStyle {
    line: FlowLineStyle;
    card: FlowCardStyle;
    // 运行状态样式
    running: FlowRunningStyle;
  }

  export interface FlowLineStyle {
    // 连线路径 manhattan-曼哈顿 smooth-平滑
    routeType: "manhattan" | "smooth" | string;
    // 连线颜色
    color: string;
    // 连线样式 solid-实线 dash-虚线
    lineStyle: "solid" | "dash" | string;
    // hover时连线颜色
    hoverColor: string;
    // hover时连线样式 none-时连线样式和lineStyle保持一致
    hoverStyle: "none" | "solid" | "dash" | string;
    // 输出点大小
    fromDotSize: number;
    // 输出点形状
    fromDotShape: "circle" | "square" | string;
    // 输出点颜色
    fromDotColor: string;
    // 输出点hover大小
    fromDotHoverSize: number;
    // 输出点hover颜色
    fromDotHoverColor: string;
    // 输入点大小
    toDotSize: number;
    // 输入点形状
    toDotShape: "circle" | "square" | string;
    // 输入点颜色
    toDotColor: string;
    // 输入点hover大小
    toDotHoverSize: number;
    // 输入点hover颜色
    toDotHoverColor: string;
  }

  export interface FlowCardStyle {
    // 开启边框阴影
    showShadow: boolean;
    // 阴影
    boxShadow?: string;
    // 圆角
    radius: FrameBorderRadius;
    // 边宽
    border: FrameBorder[];
    // 内边距
    padding: FramePadding;
    // 背景颜色
    bgColor: string;
  }

  // 运行时样式
  export interface FlowRunningStyle {
    lineColor: string;
    lineType: "solid" | "dash" | string;
    // 线条动画
    lineAnimation: "dashMove" | "dotMove" | "none" | string;
    cardBorderColor: string;
    // 运行错误颜色
    errorColor: string;
  }

  export interface FlowTypeItem extends BlockTypeItem {
    // 组件类型
    type: LogicFlow.NodeType | string;
    // 主题颜色
    color: string;
    // 主题
    theme: "light" | "dark" | string;
    // 节点默认描述 国际化文案
    defaultDescription: string;
    // 默认宽度
    width: number;
    // 默认高度
    height: number;
  }

  // 组件类型单项
  export interface BlockTypeItem {
    // 组件类型单项id
    id: string;
    // 组件类型
    type: string;
    // 组件类型单项名称
    name: string;
    // 图标类型
    iconType: IconType;
    // 图标url
    iconUrl?: string;
    // 所属分类 modal-弹框 chart-图表 layout-布局 ai-AI data-数据 filter-过滤 form-表单 other-其他
    category: string;
    // 同分类内排序权重，数值越小越靠前；未设置时排在已设置项之后
    index?: number;
  }

  export interface FlowToolbar {
    // 是否展示工具栏
    show: boolean;
    // 展示模式  hover-鼠标移入时展示 normal-常态化展示
    showMode: "hover" | "normal" | string;
    // 位置
    position: "top" | "bottom" | "left" | "right" | string;
    // 背景颜色
    bgColor: string;
    // 开启边框阴影
    showShadow: boolean;
    // 阴影
    boxShadow?: string;
    // 圆角
    radius: FrameBorderRadius;
    // 边宽
    border: FrameBorder[];
    // 内边距
    padding: FramePadding;
  }

  // 新建卡片时的网格布局
  export interface GridLayout {
    i: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }

  export interface ChartTooltip {
    // 展示tooltip
    show: boolean;
    // 浮层背景颜色
    bgColor: string;
    // 字体
    fontFamily?: string;
    // 加粗
    bold?: boolean;
    // italic
    italic?: boolean;
    // 字体
    activeFontFamily?: string;
    // 激活颜色
    activeColor?: string;
    // 加粗
    activeBold?: boolean;
    // italic
    activeItalic?: boolean;
    // 普通字体颜色
    color: string;
    // 浮层类型  all-显示全部 one-显示当前
    type: "all" | "one" | string;
    // 显示阴影
    showShadow: boolean;
    // 阴影
    boxShadow?: string;
    // 圆角
    radius?: FrameBorderRadius;
    // 边宽
    border?: FrameBorder[];
    // 内边距
    padding?: FramePadding;
  }

  export interface DisplayValue {
    id: string;
    // 字体颜色
    fontColor: string;
    // 其他颜色 背景 条形图等
    color: string;
    // 匹配操作符 default-默认
    operator: string;
    // 比较值
    compareValue?: string;
    // 展示值类型 表情包等
    showValueType: "text" | "emoji" | string;
    // 展示值
    showValue?: string;
  }

  // 图例
  export interface Legend {
    // 图例位置 none-隐藏 bottom-底部 right-右侧  bottom为默认值 left-左侧  bottomLeft-底部左侧 bottomRight-底部右侧
    // top-顶部 topLeft-顶部左侧 topRight-顶部右侧
    position?: string;
    // 图例样式 list-列举 table-表格 list为默认值
    style?: string;
    // 图例标记和文本的对齐 auto left right
    markAlign: string;
    // 编辑图形类型 dot-点 circle-圆形  square-正方形 rectangle-矩形
    markGraphType: string;
    // 图例列表的布局朝向 horizontal-水平 vertical-垂直
    orient?: string;
    // 文本颜色
    textColor?: string;
    // 文本倾斜
    textItalic?: boolean;
    // 文本加粗
    textBold?: boolean;
    // 隐藏文本
    hideText?: boolean;
    // 展示值
    displayValue?: string[];
  }

  // 视觉映射图例
  export interface VisualMapLegend {
    // left-左 rihgt-右 bottom-底部 none-不显示
    position?: string;
    // 图例列表的布局朝向 horizontal-水平 vertical-垂直 (预留)
    orient?: string;
  }

  export interface SelectOption {
    id?: string;
    label: string;
    value: BlockOptions.InputValue;
    disabled?: boolean;
  }

  export interface RadioOption extends SelectOption {
    title?: string;
    className?: string;
    required?: boolean;
  }

  export interface CheckboxOption extends SelectOption {
    title?: string;
    className?: string;
    required?: boolean;
  }

  export interface AutoCompleteOption {
    label?: string;
    value: BlockOptions.InputValue;
    disabled?: boolean;
  }
}
