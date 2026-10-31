/*
 * @Author: lazychun
 * @Date: 2026-09-14 01:52:33
 * @Last Modified by: zhangchun
 * @Last Modified time: 2026-10-02 18:14:10
 */

namespace BlockOptions {
  export interface Instance {
    // 文本组件属性
    text?: Text;
    // Markdown组件属性
    markdown?: Markdown;
    // 富文本组件属性
    richText?: RichText;
    // 数据源组件
    dbSource?: DbSource;
    // 列表组件
    table?: Table;
    // 热力图配置
    heat?: Heat;
    // 雷达图配置
    radar?: Radar;
    // 折线图配置
    line?: Line;
    // 饼图配置
    pie?: Pie;
    // K线图配置
    candlestick?: Candlestick;
    // 面板组件
    panel?: BlockPanel;
    mainPanel?: MainPanel;
    secondaryPanel?: SecondaryPanel;
    primarySidebar?: PrimarySidebar;
    statusBar?: StatusBar;
    menuBar?: MenuBar;
    functionPanel?: FunctionPanel;
    functionRender?: FunctionRender;
    // 弹框组件
    modal?: Modal;
    // 抽屉组件
    drawer?: Drawer;
    // 全局提示
    message?: Message;
    // 通知提醒
    notification?: Notification;
    // 页签组件
    tabs?: Tabs;
    // 场景组件
    scene?: Scene;
    // 分割面板属性
    splitter?: Splitter;
    // 走马灯
    carousel?: Carousel;
    // Iframe组件
    iframe?: IFrame;
    // Excel组件
    excel?: Excel;
    // Word组件
    word?: Word;
    // PPT组件
    ppt?: Ppt;
    // PDF组件
    pdf?: Pdf;
    // 二维码
    qrcode?: Qrcode;
    // 图片组件
    pic?: Image;
    // 视频组件
    video?: Video;
    // 爬虫组件
    spider?: Spider;
    // etl组件
    etlDag?: EtlDag;
    // 屏幕任务组件
    screenTask?: ScreenTask;
    think?: Think;
    // 时钟任务：按配置定时触发事件
    clock?: Clock;
    // 输入框
    input?: Input;
    // 按钮
    button?: Button;
    // 开关
    switch?: Switch;
    radio?: Radio;
    checkbox?: Checkbox;
    autoComplete?: AutoComplete;
    // 滑动条
    slider?: Slider;
    // 下拉框
    select?: Select;
    // 通用过滤器
    filter?: FilterCard;
    // 时间过滤器
    timeFilter?: TimeFilter;
    // 变量
    variable?: VariableCard;
    // 代码
    code?: CodeCard;
    // 终端
    terminal?: TerminalCard;
    // 多选下拉框
    mulitSelect?: MulitSelect;
    // 表单容器
    form?: Form;
    // 评分
    rate?: Rate;
    // 日期选择器
    datePicker?: DatePicker;
    // 颜色选择器
    colorPicker?: ColorPicker;
    cascader?: Cascader;
    group?: Group;
    // 分组
    [string]: object;
  }

  export interface Text {
    fontSize?: number;
    // 是否加粗
    bold?: boolean;
    // 是否为斜体
    italic?: boolean;
    // 文本颜色
    fontColor?: string;
    // 水平对齐方式
    hAlign?: "left" | "center" | "right";
    // 垂直对齐方式
    vAlign?: "top" | "middle" | "bottom";
    // 自动换行
    autoNewline?: boolean;
    // 文本高亮配置
    textHighLight?: UI.HighLightText[];
    // 文本内容
    content?: string;
  }

  export interface Markdown {
    content?: string;
    fontSize?: number;
    bold?: boolean;
    italic?: boolean;
    fontColor?: string;
    lineHeight?: number;
    scroll?: boolean;
    openLinksInNewTab?: boolean;
  }

  export interface RichText {
    content?: RichTextNode[];
  }

  export type InputType = "text" | "password" | "number" | "textarea" | string;

  export type InputValue = string | number;

  export interface InputStyle {
    // 背景颜色
    bgColor?: string;
    // 尺寸
    size?: "small" | "middle" | "large";
    // 输入框宽度
    width?: string;
    // 输入框高度
    height?: string;
    // 开启边框阴影
    showShadow?: boolean;
    // 阴影
    shadow?: string;
    // 圆角
    radius?: Widget.FrameBorderRadius;
    // 边宽
    border?: Widget.FrameBorder[];
  }

  export interface Input {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    // 校验触发方式 默认["onChange"]
    validateTrigger?: string[];
    // 输入框样式
    inputStyle?: InputStyle;
    // 未输入时提示
    placeholder?: string;
    // 输入类型 text-文本 password-密码 number-数字
    inputType?: InputType;
    // 默认值
    defaultValue?: InputValue;
    // 前缀 [icon]图标名称（图标管理中的名称，或内置IconType值）
    prefix?: string;
    // 后缀 [icon]图标名称（图标管理中的名称，或内置IconType值）
    suffix?: string;
    disabled?: boolean;
    readOnly?: boolean;
    allowClear?: boolean;
    maxLength?: number;
    minLength?: number;
    showCount?: boolean;
    // textarea类型 行数
    rows?: number;
    // number类型 最小值
    min?: number;
    // number类型 最大值
    max?: number;
    // number类型 步长
    step?: number;
    // 校验规则
    validateRuleIds?: string[];
    // 标签 可不填
    formItemLabel?: string;
  }

  export interface SelectOption {
    id?: string;
    label: string;
    value: InputValue;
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
    value: InputValue;
    disabled?: boolean;
  }

  export interface Select {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    // 校验触发方式 默认["onChange"]
    validateTrigger?: string[];
    // 输入框样式
    inputStyle?: InputStyle;
    // 未输入时提示
    placeholder?: string;
    // 选项
    options?: SelectOption[];
    // 默认值
    defaultValue?: InputValue;
    // 前缀 [icon]图标名称（图标管理中的名称，或内置IconType值）
    prefix?: string;
    // 后缀 [icon]图标名称（图标管理中的名称，或内置IconType值）
    suffix?: string;
    disabled?: boolean;
    readOnly?: boolean;
    allowClear?: boolean;
    showCount?: boolean;
    // 校验规则
    validateRuleIds?: string[];
    // 标签 可不填
    formItemLabel?: string;
  }

  export interface MulitSelect extends Select {
    // 默认值
    defaultValue?: InputValue[];
  }

  // 评分配置
  export interface Rate {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    // 允许半选
    allowHalf?: boolean;
    // 星星数量 默认5
    count: number;
    // 自定义字符或图标 例如：⭐   [icon]图标名称
    character?: string;
    // 自定义提示 例如：["1分","2分","3分","4分","5分"]
    tooltips?: string[];
    // 标签 可不填
    formItemLabel?: string;
    // 尺寸
    size?: "small" | "middle" | "large";
    // 选中的星星颜色
    activeColor?: string;
    // 默认星星颜色
    inactiveColor?: string;
    // 默认值
    defaultValue?: number;
    disabled?: boolean;
  }

  // Switch配置
  export interface Switch {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    // 尺寸
    size?: "small" | "middle" | "large";
    // 默认值
    defaultValue?: boolean;
    disabled?: boolean;
    // 标签 可不填
    formItemLabel?: string;
  }

  export interface Slider {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    // 默认值
    defaultValue?: number | [number, number];
    disabled?: boolean;
    // 标签 可不填
    formItemLabel?: string;

    /**
     * 是否只能拖拽到刻度上
     */
    dots?: boolean;
    /**
     * marks 不为空对象时有效，值为 true 时表示值为包含关系，false 表示并列
     */
    included?: boolean;
    /**
     * 刻度标记
     * key 的类型必须为 number 且取值在闭区间 [min, max] 内
     */
    marks?: Record<number, any>;
    /**
     * 最大值
     */
    max?: number;
    /**
     * 最小值
     */
    min?: number;
    /**
     * 双滑块模式
     */
    range?: boolean;
    /**
     * 反向坐标轴
     */
    reverse?: boolean;
    /**
     * 步长，取值必须大于 0，并且可被 (max - min) 整除。
     */
    step?: number | null;
    /**
     * 值为 true 时，Slider 为垂直方向
     */
    vertical?: boolean;
    /**
     * Tooltip 配置
     */
    tooltip?: {
      open?: boolean;
      placement?: string;
    };
  }

  // 单选框配置
  export interface Radio {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    validateTrigger?: string[];
    options?: RadioOption[];
    block?: boolean;
    buttonStyle?: "outline" | "solid";
    name?: string;
    optionType?: "default" | "button";
    orientation?: "horizontal" | "vertical";
    radioGroup?: boolean;
    size?: "small" | "middle" | "large";
    vertical?: boolean;
    // 默认值
    defaultValue?: InputValue;
    disabled?: boolean;
    validateRuleIds?: string[];
    // 标签 可不填
    formItemLabel?: string;
  }

  // 多选框配置
  export interface Checkbox {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    validateTrigger?: string[];
    options?: CheckboxOption[];
    orientation?: "horizontal" | "vertical";
    indeterminate?: boolean;
    name?: string;
    // 默认值
    defaultValue?: InputValue[];
    disabled?: boolean;
    validateRuleIds?: string[];
    // 标签 可不填
    formItemLabel?: string;
  }

  // 自动完成配置
  export interface AutoComplete {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    validateTrigger?: string[];
    inputStyle?: InputStyle;
    placeholder?: string;
    options?: AutoCompleteOption[];
    allowClear?: boolean;
    backfill?: boolean;
    defaultActiveFirstOption?: boolean;
    defaultOpen?: boolean;
    filterOption?: boolean;
    popupMatchSelectWidth?: boolean | number;
    size?: "small" | "middle" | "large";
    status?: "error" | "warning";
    variant?: "outlined" | "borderless" | "filled" | "underlined";
    // 默认值
    defaultValue?: InputValue;
    disabled?: boolean;
    validateRuleIds?: string[];
    // 标签 可不填
    formItemLabel?: string;
  }

  // 日期选择器配置
  export type DatePickerPickerType =
    | "date"
    | "week"
    | "month"
    | "quarter"
    | "year"
    | "time"
    | string;

  export type DatePickerPlacement =
    | "topLeft"
    | "topRight"
    | "bottomLeft"
    | "bottomRight"
    | string;

  export interface DatePickerPreset {
    label: string;
    value: InputValue | string;
  }

  export interface DatePicker {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    validateTrigger?: string[];
    format?: string | string[];
    placeholder?: string;
    allowClear?: boolean | { clearIcon?: string };
    defaultOpen?: boolean;
    size?: "small" | "middle" | "large";
    status?: "error" | "warning";
    variant?: "outlined" | "borderless" | "filled" | "underlined";
    picker?: DatePickerPickerType;
    showTime?: boolean | Record<string, unknown>;
    needConfirm?: boolean;
    placement?: DatePickerPlacement;
    presets?: DatePickerPreset[];
    preserveInvalidOnBlur?: boolean;
    order?: boolean;
    inputReadOnly?: boolean;
    multiple?: boolean;
    minDate?: InputValue | string;
    maxDate?: InputValue | string;
    disabledDate?: string;
    disabledTime?: string;
    // 默认值
    defaultValue?: InputValue | string;
    disabled?: boolean;
    validateRuleIds?: string[];
    // 标签 可不填
    formItemLabel?: string;
  }

  // 颜色选择器配置
  export type ColorPickerFormat = "hex" | "rgb" | "hsb" | string;

  export type ColorPickerMode =
    | "single"
    | "gradient"
    | ("single" | "gradient")[]
    | string;

  export type ColorPickerTrigger = "hover" | "click" | string;

  export type ColorPickerPlacement =
    | "topLeft"
    | "topRight"
    | "bottomLeft"
    | "bottomRight"
    | string;

  export type ColorPickerValue =
    | string
    | {
        color: string;
        percent: number;
      }[];

  export interface ColorPickerPreset {
    label: string;
    defaultOpen?: boolean;
    key?: string | number;
    colors: ColorPickerValue[];
  }

  export interface ColorPicker {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    validateTrigger?: string[];
    format?: ColorPickerFormat;
    placeholder?: string;
    allowClear?: boolean;
    defaultOpen?: boolean;
    size?: "small" | "middle" | "large";
    status?: "error" | "warning";
    variant?: "outlined" | "borderless" | "filled" | "underlined";
    defaultFormat?: ColorPickerFormat;
    mode?: ColorPickerMode;
    open?: boolean;
    placement?: ColorPickerPlacement;
    presets?: ColorPickerPreset[];
    showText?: boolean;
    trigger?: ColorPickerTrigger;
    arrow?: boolean | { pointAtCenter: boolean };
    disabledAlpha?: boolean;
    disabledFormat?: boolean;
    destroyTooltipOnHide?: boolean;
    destroyOnHidden?: boolean;
    // 默认值
    defaultValue?: ColorPickerValue;
    value?: ColorPickerValue;
    disabled?: boolean;
    validateRuleIds?: string[];
    // 标签 可不填
    formItemLabel?: string;
  }

  export type CascaderOptionValue = string | number;
  export type CascaderSingleValue = CascaderOptionValue[];
  export type CascaderMultipleValue = CascaderOptionValue[][];
  export type CascaderValue = CascaderSingleValue | CascaderMultipleValue;

  export interface CascaderOption {
    label: string;
    value: CascaderOptionValue;
    disabled?: boolean;
    disableCheckbox?: boolean;
    children?: CascaderOption[];
    isLeaf?: boolean;
    loading?: boolean;
    [key: string]: unknown;
  }

  export interface CascaderFieldNames {
    label?: string;
    value?: string;
    children?: string;
  }

  export interface CascaderShowSearch {
    filter?: unknown;
    render?: unknown;
    sort?: unknown;
    matchInputWidth?: boolean;
    limit?: number;
  }

  export type CascaderExpandTrigger = "click" | "hover";
  export type CascaderPlacement =
    | "bottomLeft"
    | "bottomRight"
    | "topLeft"
    | "topRight";
  export type CascaderShowCheckedStrategy =
    | "SHOW_PARENT"
    | "SHOW_CHILD"
    | string;

  // 级联选择器配置
  export interface Cascader {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    validateTrigger?: string[];
    placeholder?: string;
    allowClear?: boolean;
    autoClearSearchValue?: boolean;
    changeOnSelect?: boolean;
    defaultOpen?: boolean;
    //  [icon]图标名称（图标管理中的名称，或内置IconType值）
    expandIcon?: string;
    expandTrigger?: CascaderExpandTrigger;
    multiple?: boolean;
    maxTagCount?: number | "responsive";
    maxTagPlaceholder?: string;
    maxTagTextLength?: number;
    open?: boolean;
    placement?: CascaderPlacement;
    size?: "small" | "middle" | "large";
    status?: "error" | "warning";
    variant?: "outlined" | "borderless" | "filled" | "underlined";
    options?: CascaderOption[];
    defaultValue?: CascaderValue;
    value?: CascaderValue;
    showCheckedStrategy?: CascaderShowCheckedStrategy;
    showSearch?: boolean | CascaderShowSearch;
    // [icon]图标名称（图标管理中的名称，或内置IconType值）
    suffixIcon?: string;
    disabled?: boolean;
    validateRuleIds?: string[];
    // 标签 可不填
    formItemLabel?: string;
  }

  export interface ModalFooter {
    // 是否展示footer  默认展示
    show?: boolean;
    // 是否显示确定按钮
    showOkButton?: boolean;
    // 是否显示取消按钮
    showCancelButton?: boolean;
    // 确定按钮文本
    okButtonText?: string;
    // 取消按钮文本
    cancelButtonText?: string;
    // 确定按钮类型
    okType?: "primary" | "info" | "success" | "warning" | "danger" | "link";
  }

  // Modal弹框
  export interface Modal {
    // Modal标题
    title?: string;
    // Modal title颜色
    titleColor?: string;
    // 弹窗footer配置
    footer?: ModalFooter;
    // 宽度
    width?: number | string;
    // 高度
    height?: string;
    // 是否居中显示
    centered?: boolean;
    // 是否显示关闭按钮
    closable?: boolean;
    // 关闭图标  [icon]图标名称（图标管理中的名称，或内置IconType值）
    closeIcon?: string;
    // 是否允许键盘esc关闭
    keyboard?: boolean;
    // 是否展示蒙层
    mask?: boolean;
    // 点击蒙层是否允许关闭  mask为true时生效
    maskClosable?: boolean;
    // 容器子组件
    box: ItemsBox;
  }

  // Drawer抽屉
  export interface Drawer {
    // Drawer标题
    title?: string;
    // Drawer title颜色
    titleColor?: string;
    // 弹窗footer配置
    footer?: ModalFooter;
    // 抽屉方向
    placement?: "top" | "right" | "bottom" | "left";
    // 是否显示关闭按钮
    closable?: boolean;
    // 关闭图标  [icon]图标名称（图标管理中的名称，或内置IconType值）
    closeIcon?: string;
    // 抽屉宽度
    size?: "default" | "large" | number | string;
    // 是否启用拖拽改变尺寸
    resizable?: boolean;
    // 可拖拽的最大尺寸（宽度或高度，取决于 placement）
    maxSize?: number;
    // 是否展示蒙层
    mask?: boolean;
    // 点击蒙层是否允许关闭  mask为true时生效
    maskClosable?: boolean;
    // 是否允许键盘esc关闭
    keyboard?: boolean;
    // 用于设置多层 Drawer 的推动行为
    pushDistance?: number;
    // 容器子组件
    box: ItemsBox;
  }

  // 全局提示
  export interface Message {
    // 内容类型，text为简单文本(默认值)，itemsBox为自定义UI
    contentType?: "text" | "itemsBox";
    // 提示消息
    content?: string;
    // 自定义内容UI
    contentItemsBox?: ItemsBox;
    // 提示类型
    type?: "success" | "info" | "warning" | "error" | "loading";
    // 提示持续时间（毫秒）
    duration?: number;
    icon?: string;
    pauseOnHover?: boolean;
  }

  // 通知提醒
  export interface Notification {
    // 通知标题
    title?: string;
    // 描述类型，text为简单文本(默认值)，itemsBox为自定义UI
    descriptionType?: "text" | "itemsBox";
    // 简单描述文本，为空时 descriptionType为text时生效
    description?: string;
    // 自定义描述UI，descriptionType为itemsBox时生效
    descriptionItemsBox?: ItemsBox;
    // 通知类型
    type?: "success" | "info" | "warning" | "error";
    // 通知持续时间（毫秒）
    duration?: number | false;
    placement?:
      | "top"
      | "topLeft"
      | "topRight"
      | "bottom"
      | "bottomLeft"
      | "bottomRight";
    closable?: boolean;
    closeIcon?: string;
    icon?: string;
    showProgress?: boolean;
    pauseOnHover?: boolean;
    role?: "alert" | "status" | string;
  }
  // 二维码
  export interface Qrcode {
    // 渲染类型
    renderType?: "canvas" | "svg";
    // [icon]图标名称（图标管理中的名称，或内置IconType值）
    icon: string;
    // icon大小
    iconSize?: number;
    // 二维码内容
    value?: string;
    // 二维码大小
    size?: number;
    // 二维码颜色
    color?: string;
    // 二维码背景颜色
    backgroundColor?: string;
  }

  // 按钮
  export type ButtonPresetColors =
    | "blue"
    | "purple"
    | "cyan"
    | "green"
    | "magenta"
    | "pink"
    | "red"
    | "orange"
    | "yellow"
    | "volcano"
    | "geekblue"
    | "lime"
    | "gold";

  export type ButtonColor =
    | "default"
    | "primary"
    | "danger"
    | ButtonPresetColors
    | string;

  export type ButtonVariant =
    | "outlined"
    | "dashed"
    | "solid"
    | "filled"
    | "text"
    | "link"
    | string;

  export type ButtonType = "primary" | "dashed" | "link" | "text" | "default";

  export type ButtonShape = "default" | "circle" | "round" | string;

  export type ButtonSize = "large" | "middle" | "small" | string;

  export type ButtonIconPlacement = "start" | "end" | string;

  export type ButtonHtmlType = "submit" | "reset" | "button" | string;

  export interface ButtonLoadingConfig {
    delay?: number;
    icon?: string;
  }

  export interface Button {
    // 变量名称 默认为button  不能有中文和特殊字符
    varName?: string;
    // 按钮文本
    text?: string;
    // 两个中文字符之间是否自动插入空格
    autoInsertSpace?: boolean;
    // 是否占满父容器宽度（Block 按钮）
    block?: boolean;
    // 按钮颜色（default/primary/danger/预设色等，优先于 type）
    color?: ButtonColor;
    // 危险按钮（删除/高风险操作场景）
    danger?: boolean;
    // 是否禁用
    disabled?: boolean;
    // 幽灵按钮（透明背景，常用于有色背景）
    ghost?: boolean;
    // 原生 button 的 type
    htmlType?: ButtonHtmlType;
    // [icon]图标名称（图标管理中的名称，或内置IconType值）
    icon?: string;
    // 图标位置
    iconPlacement?: ButtonIconPlacement;
    // 加载中；可配置延迟与自定义加载图标
    loading?: boolean | ButtonLoadingConfig;
    // 按钮形状
    shape?: ButtonShape;
    // 按钮大小
    size?: ButtonSize;
    // 按钮类型语法糖（与 color/variant 同时存在时，以 color/variant 为准）
    buttonType?: ButtonType;
    // 按钮变体（outlined/solid/filled/text/link 等）
    variant?: ButtonVariant;
  }

  export interface Form {
    // 变量名称 默认为inputValue  不能有中文和特殊字符
    varName?: string;
    // label左对齐
    labelAlign?: "left" | "right";
    // 表单容器子组件
    box: ItemsBox;
  }
  export interface RichTextNode {
    type?: string;
    children?: RichTextNode[];
    text?: string;
    [key: string]: unknown;
  }

  // 数据源配置
  export interface DbSource {
    // 页签位置
    tabsPosition?: "left" | "top" | "right" | "bottom";
    // 数据源信息id
    // dbInfoId?: string;
    // 是否是引用的数据源 如果是引用的，无法修改配置，只能修改原配置
    isRef?: boolean;
    // 数据源信息 与dbs配置中数据源同步
    dsInfo?: Db.DbSourceItem;
  }

  // 热力图配置
  export interface Heat {
    // 展示标识
    showLabel: boolean;
    // 热力图类型 basic-基础热力图 calendar-日历热力图
    graphType: "basic" | "calendar" | string;
    // 日历方向 horizontal-水平 vertical-垂直
    calendarOrient: "horizontal" | "vertical" | string;
    // 拆分日历 year-按年拆分（默认）  month-按月拆分 none-不拆分
    calendarSplitType: "year" | "month" | "none" | string;
    // 颜色范围类型 gradient-渐变 custom-自定义
    colorRangeType: "gradient" | "custom" | string;
    // 渐变颜色类型
    gradientType: string;
    // 渐变反转
    gradirentReverse: boolean;
    // 等级含义
    displayValues: DisplayValue[];
  }

  // 雷达配置
  export interface Radar {
    // 雷达类型 basic-基础雷达 aqi-AQI雷达图
    graphType: string;
    // 展示模式
    displayMode: "single" | "mulit";
    // 雷达指标最大值
    maxValues: MetricMaxValue[];
    // 等级含义
    lineColors?: DisplayValue[];
  }

  // 指标最大值
  export interface MetricMaxValue {
    queryId: string;
    // 最大值 如果不设置就用默认的最大值
    maxValue?: number;
    maxValueUnit?: string;
  }

  // 折线图单查询样式配置
  export interface LineQueryGraph {
    // 查询id
    queryId: string;
    // 展示模式（为空回退全局配置）
    graphType?: "line" | "area" | "bar" | "dash" | "dot";
    // 折线类型（为空回退全局配置）
    lineType?: "default" | "smooth" | "step";
    // 线宽/散点大小
    lineWidth?: number;
    // 单项颜色主题（为空回退全局配置）
    graphTheme?: string;
    // 自定义颜色
    customColor?: string;
    // 面积透明度0-1
    fillAlpha?: number;
    // 面积填充颜色
    fillColor?: string;
  }

  // 折线图配置
  export interface Line {
    // 展示模式：line 折线 area 面积 bar 柱状 dash 虚线 dot 散点
    graphType?: "line" | "area" | "bar" | "dash" | "dot";
    // 折线类型：default 斜角 smooth 圆角 step 直角
    lineType?: "default" | "smooth" | "step";
    // 是否展示数据缩放滚动条
    showDataZoom?: boolean;
    // 是否展示标记点
    showSymbol?: boolean;
    // 线宽
    lineWidth?: number;
    // 个性化查询样式
    queryGraphs?: LineQueryGraph[];
  }

  // 饼图配置
  export interface Pie {
    // 展示模式：pie 饼图 ring 环形图 rose 玫瑰图
    graphType?: "pie" | "ring" | "rose";
    // 玫瑰图类型：radius 半径 area 等分
    roseType?: "radius" | "area";
    // 是否展示标签
    showLabel?: boolean;
  }

  // K线图配置
  export interface Candlestick {
    // 开盘值对应的查询项id
    openQueryId?: string;
    // 收盘值对应的查询项id
    closeQueryId?: string;
    // 最低值对应的查询项id
    lowQueryId?: string;
    // 最高值对应的查询项id
    highQueryId?: string;
    // 阳线(上涨)颜色
    upColor?: string;
    // 阳线(上涨)边框颜色
    upBorderColor?: string;
    // 阴线(下跌)颜色
    downColor?: string;
    // 阴线(下跌)边框颜色
    downBorderColor?: string;
    // 是否展示连线(连接各个收盘点)
    showLine?: boolean;
    // 连线颜色
    lineColor?: string;
    // 是否展示数据缩放滚动条
    showDataZoom?: boolean;
    // 自定义连线（MA等叠加线）
    customLines?: CandlestickCustomLine[];
  }

  // K线图自定义连线
  export interface CandlestickCustomLine {
    // 唯一标识
    id: string;
    // 绑定的查询项id
    queryId?: string;
    // 线名称（如MA5、MA10）
    name?: string;
    // 线颜色
    color?: string;
    // 线宽
    width?: number;
    // 是否显示
    show?: boolean;
  }

  // 列表配置
  export interface Table {
    // 表格大小
    tableSize: "small" | "middle" | "large" | string;
    // 列对齐方式
    colAlign: "left" | "right" | "center" | string;
    // 是否分页 默认为true
    paging: boolean;
    // 默认分页数量  默认为10
    pageSize: number;
    // 左侧冻结列
    frozenLeft?: number;
    // 右侧冻结列
    frozenRight?: number;
    // 列设置
    tableCols: TableCol[];
  }

  // 表格列设置
  export interface TableCol {
    id: string;
    // 列名称  在type为system时，对应的dataIndex
    colName: string;
    // 是否开启排序 默认为true
    sortable: boolean;
    // 列宽
    width?: string;
    // 列类型 custom-自定义
    type: "system" | "custom" | string;
    // 单项列对齐方式
    align?: "left" | "right" | "center" | string;
    // 列展示类型 text-文本  link-跳转 可自定义跳转路径或选择action  colorBg-彩色背景 bar-条形图 pie-饼图 inputText-可输入文本框 inputSelect-输入选择框
    displayType:
      | "text"
      | "link"
      | "colorBg"
      | "bar"
      | "pie"
      | "inputText"
      | "inputSelect"
      | "inputSwitch"
      | "btnSwitch"
      | "btnButton"
      | "btnDropdown";

    // 展示值映射
    displayValues: DisplayValue[];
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

  // iframe组件配置
  export interface IFrame {
    // iframe链接
    url?: string;
  }

  type Path = string[];
  export interface OutParam {
    path: Path;
    dataType: string;
  }

  // 爬虫配置
  export interface Spider {
    // 数据获取类型 request-接口请求 spider-爬虫获取
    type: "request" | "spider" | string;
    // 接口或相关网页url
    url?: string;
    // 请求类型 post get
    requestType?: "post" | "get" | string;
    // post请求入参
    postParams: object | object[];
    // 出参配置
    outParams: OutParam[];
    // 出参类型 query-请求数据 mock-模拟数据
    outParamsType: "query" | "mock" | string;
    // 模拟返回数据
    mockResp?: object | object[];
    // 定时执行时间表达式 once-只执行一次
    executeCron?: string;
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
    radius: Widget.FrameBorderRadius;
    // 边宽
    border: Widget.FrameBorder[];
    // 内边距
    padding: Widget.FramePadding;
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
    radius: Widget.FrameBorderRadius;
    // 边宽
    border: Widget.FrameBorder[];
    // 内边距
    padding: Widget.FramePadding;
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

  // etl数据处理配置
  export interface EtlDag {
    etlFlow: LogicFlow.ETLFlow;
    flowStyle: FlowStyle;
    toolbar: FlowToolbar;
  }

  export interface ScreenTask {
    screenFlow: LogicFlow.ScreenTaskFlow;
    flowStyle: FlowStyle;
    toolbar: FlowToolbar;
  }
  export interface Think {
    thinkFlow: LogicFlow.ThinkFlow;
    flowStyle: FlowStyle;
    toolbar: FlowToolbar;
  }

  export type ClockMode = "interval" | "cron" | "daily" | "once";

  export type ClockIntervalUnit = "second" | "minute" | "hour";

  // 定时触发器。到点后按「定时触发」把出参送给关联卡片
  export interface Clock {
    enabled?: boolean;
    autoStart?: boolean;
    mode?: ClockMode;
    interval?: number;
    intervalUnit?: ClockIntervalUnit;
    // 五段 cron：分 时 日 月 周
    cron?: string;
    // HH:mm
    time?: string;
    // 0-6，0 为周日。空表示每天
    weekdays?: number[];
    // YYYY-MM-DD HH:mm:ss
    onceAt?: string;
    // 0 表示不限制自动触发次数
    maxRuns?: number;
    payload?: string;
  }
  // 面板配置
  export interface BlockPanel {
    box: ItemsBox;
  }
  /** 功能卡片输入框的全局搜索正则。命中后可从全局搜索打开功能并填入该输入框 */
  export interface FunctionSearchMatch {
    id: string;
    /** 输入框组件 id */
    blockId: string;
    /** 搜索正则，匹配的是全局搜索框里的整段文本 */
    pattern: string;
  }

  export interface FunctionPanel extends BlockPanel {
    logoPath?: string;
    searchMatches?: FunctionSearchMatch[];
  }

  // 主面板配置
  export interface MainPanel extends BlockPanel {
    box: ItemsBox;
  }

  // 次面板配置
  export interface SecondaryPanel {
    box: ItemsBox;
  }

  // 状态栏配置
  export interface StatusBar {
    box: ItemsBox;
  }

  // 主侧边栏配置
  export interface PrimarySidebar {
    box: ItemsBox;
  }

  export interface HeaderMenu extends FrameState.Menu {}

  // 菜单栏
  export interface MenuBar {
    // 自定义菜单
    customMenus: HeaderMenu[];
  }

  // 功能渲染组件
  export interface FunctionRender {
    funcId: string;
  }

  // Excel 转出的数据源列
  export interface ExcelDataSourceColumn {
    // 图表里看到的列名
    name: string;
    // SQLite 列名
    columnName?: string;
    dataType?: string;
    colType?: string;
    unit?: string;
    precision?: number;
    dbColumnId?: string;
    dsColumnId?: string;
  }

  // 用户改过的列属性。下次同步按列名套回去，避免自动判断覆盖掉指标、时间
  export interface ExcelColumnRole {
    sheetName: string;
    columnName: string;
    colType?: string;
    dataType?: string;
    unit?: string;
    precision?: number;
  }

  // Excel 每个工作表对应一张数据源表
  export interface ExcelDataSourceTable {
    sheetName: string;
    tableName: string;
    dbTableId: string;
    dsTableId: string;
    rowCount?: number;
    columns?: ExcelDataSourceColumn[];
  }

  // Excel 转 SQLite 数据源
  export interface ExcelDataSource {
    enabled?: boolean;
    // file-整个文件 range-指定行列
    mode?: "file" | "range" | string;
    // 用户填写的数据源名称，空则用文件名
    name?: string;
    // 实际写入的数据源名称（重名时会加后缀）
    syncedName?: string;
    // 工作表名，空表示全部
    sheet?: string;
    // 表头行，从 1 开始
    headerRow?: number;
    startRow?: number;
    endRow?: number;
    // 列号，从 1 开始
    startCol?: number;
    endCol?: number;
    dbId?: string;
    dsId?: string;
    sqlite3Id?: string;
    lastSyncAt?: string;
    tables?: ExcelDataSourceTable[];
    // 用户设置的列属性，同步时优先于自动判断
    columnRoles?: ExcelColumnRole[];
    truncated?: boolean;
    error?: string;
  }

  // Excel组件
  export interface Excel {
    // 存储类型 本地存储-localJson 文件存储-file
    storageType: "localJson" | "file" | string;
    // 文件格式 csv xlsx 默认
    fileType: string;
    // Excel文件路径 文件存储时需填
    filePath?: string;
    // 是否开启暗黑模式
    darkMode?: boolean;
    // 内容 本地存储时需填 格式为json字符串
    content?: string;
    // 转数据源配置。开启后表格内容同步到 SQLite，供其他图表查询
    dataSource?: ExcelDataSource;
  }

  // Word组件
  export interface Word {
    // 存储类型 本地存储-localJson 文件存储-file
    storageType: "localJson" | "file" | string;
    // 文件格式 docx 默认
    fileType: string;
    // Word文件路径 文件存储时需填
    filePath?: string;
    // 是否开启暗黑模式
    darkMode?: boolean;
    // 内容 本地存储时需填 格式为json字符串
    content?: string;
  }

  // PPT 组件
  export interface Ppt {
    // 存储类型 本地存储-localJson 文件存储-file
    storageType: "localJson" | "file" | string;
    // 文件格式 pptx 默认
    fileType: string;
    // PPT文件路径 文件存储时需填
    filePath?: string;
    // 是否开启暗黑模式
    darkMode?: boolean;
    // 内容 本地存储时需填 格式为json字符串
    content?: string;
  }

  // PDF组件
  export interface Pdf {
    // PDF文件路径 文件存储时需填
    filePath?: string;
    content?: string;
  }

  // 页签配置
  export interface Tabs {
    // 选中的Box Id
    selectedBox: string;
    // tab位置
    tabsPosition: "left" | "right" | "top" | "bottom" | string;
    // 页签样式
    tabsType: "line" | "card" | string;
    // 页签大小
    tabsSize: "small" | "middle" | "large" | string;
    // 页签居中显示
    tabsCentered?: boolean;
    // 内容边距
    contentMargin?: number;
    // 是否可编辑 启用后可直接在仪表盘编辑，新建或删除tab
    editable?: boolean;
    // 页签间隔
    tabBarGutter?: number;
    // 性能
    // 被隐藏时是否渲染 DOM 结构
    forceRender?: boolean;
    // 被隐藏时是否销毁 DOM 结构
    destroyOnHidden?: boolean;
    boxs: TabBox[];
  }

  // 分割面板配置
  export interface Splitter {
    // 分割面板方向
    direction: "horizontal" | "vertical" | string;
    panels: SplitterPanel[];
    // 延迟渲染模式  延迟渲染模式，拖拽时不会立即更新大小，而是等到松手时才更新
    lazy: boolean;
    // 开启快速折叠
    collapsibleEnable: boolean;
    // 快速折叠
    collapsible: SplitterCollapsible;
  }

  export interface SplitterCollapsible {
    start: boolean;
    end: boolean;
    showCollapsibleIcon: "show" | "hidden" | "auto";
  }

  export interface SplitterPanel {
    id: string;
    // 初始大小
    defaultSize?: number;
    // 默认值单位
    defaultSizeUnit: string;
    // 最小值
    minSize?: number;
    // 单位
    minSizeUnit: string;
    // 最大值
    maxSize?: number;
    // 最大值单位
    maxSizeUnit: string;
    //是否开启拖拽伸缩
    resizable: boolean;
    // 分割面板容器
    box: ItemsBox;
  }

  export type CarouselEffect = "scrollx" | "fade";

  export type CarouselDotPlacement = "top" | "bottom" | "start" | "end";

  // 走马灯的一页，可放入其他卡片
  export interface CarouselSlide extends ItemsBox {
    customName?: string;
  }

  // 走马灯配置
  export interface Carousel {
    // 初始展示的幻灯片
    selectedBox?: string;
    slides: CarouselSlide[];
    autoplay?: boolean;
    // 自动切换间隔，秒
    autoplaySpeed?: number;
    dots?: boolean;
    dotPlacement?: CarouselDotPlacement;
    effect?: CarouselEffect;
    // 切换动画时长，毫秒
    speed?: number;
    infinite?: boolean;
    arrows?: boolean;
    // 预览时拖拽或滑动切换
    draggable?: boolean;
    pauseOnHover?: boolean;
  }

  export type ImageMode = "preview" | "decorate";

  export type ImageFit = "contain" | "cover" | "fill";

  export type VideoFit = "contain" | "cover" | "fill";

  // 视频配置。上传缓存与在线地址二选一
  export interface Video {
    url?: string;
    cacheKey?: string;
    ext?: string;
    fileName?: string;
    fit?: VideoFit;
    autoplay?: boolean;
    loop?: boolean;
    muted?: boolean;
  }

  // 图片配置
  export interface Image {
    // 在线图片地址
    url?: string;
    // 上传后的缓存
    cacheKey?: string;
    ext?: string;
    // 原始文件名
    fileName?: string;
    // preview 预览 | decorate 修饰
    mode?: ImageMode;
    // 卡片内适配
    fit?: ImageFit;
    // 展示不透明度 0-1，不改像素
    opacity?: number;
  }

  export interface TabBox extends ItemsBox {
    // 自定义tab名
    customName?: string;
  }

  // 场景配置
  export interface Scene {
    // 选中的Box Id 场景初始展示的页面
    selectedBox?: string;
    // 场景页面
    boxs: SceneBox[];
    // 预览时是否展示页面导航栏 默认隐藏，仅通过事件切换页面
    showNavigator?: boolean;
  }

  // 场景页面
  export interface SceneBox extends ItemsBox {
    // 页面名称 为空时展示默认名称 页面1、页面2...
    name?: string;
  }

  // 组件box
  export interface ItemsBox {
    // boxId
    id: string;
    blocks: BlockRel[];
  }

  // 包含的组件项指针
  export interface BlockRel {
    // 组件id
    id: string;
  }

  export type FilterFieldKind = "dimension" | "metric" | "custom";

  export type FilterControl = "text" | "number" | "select" | "multiSelect";

  export type FilterApplyMode = "instant" | "manual";

  export interface FilterFieldOption {
    label: string;
    value: string;
  }

  // 通用过滤器上的一个过滤项。id 作为联动出参，关联到其他卡片的维度或指标
  export interface FilterField {
    id: string;
    // 来源数据源列，勾选维度或指标时写入。自定义过滤项没有这一项
    dsColumnId?: string;
    // 自定义过滤项。维度和指标列的选项来自列值，自定义项自己配置值
    custom?: boolean;
    // 自定义过滤项的 key，联动时仍用 id，key 用来识别这项
    key?: string;
    kind: FilterFieldKind;
    name: string;
    // 卡片上展示的名称，为空时用列名
    alias?: string;
    // 当前生效的操作符，需落在 operators 里
    operator?: Filter.OperatorType;
    // 允许切换的操作符。多于一个时，卡片上的符号可切换
    operators?: Filter.OperatorType[];
    control?: FilterControl;
    placeholder?: string;
    defaultValue?: string;
    options?: FilterFieldOption[];
  }

  export type VariableControl = "text" | "number" | "select" | "multiSelect";

  // custom-手写选项  dimension-数据源维度列的去重值
  export type VariableOptionSource = "custom" | "dimension";

  export interface VariableOption {
    id?: string;
    label: string;
    value: string;
  }

  // 变量卡片上的一个变量。id 作为过滤事件出参，name 是给用户看的变量名
  export interface VariableItem {
    id: string;
    name: string;
    label?: string;
    control?: VariableControl;
    operator?: Filter.OperatorType;
    placeholder?: string;
    defaultValue?: string;
    options?: VariableOption[];
    // 卡片上是否显示 $变量名。默认显示
    showName?: boolean;
    // 选项之外仍可输入值。默认允许
    allowCustom?: boolean;
    // 单选、多选的选项来源。默认手写
    optionSource?: VariableOptionSource;
    dsSourceId?: string;
    dsTableId?: string;
    dsColumnId?: string;
    // 单选时按间隔轮播选项值。默认关闭
    carousel?: boolean;
    // 轮播间隔，单位秒。开启轮播后生效，默认 5
    carouselInterval?: number;
  }

  // 变量卡片。改值后通过过滤事件把值送到关联卡片的查询里
  export interface VariableCard {
    items?: VariableItem[];
    applyMode?: FilterApplyMode;
    showClear?: boolean;
  }

  // 时间过滤器保存的默认时间。relativeTime 有值时查询按相对时间重算
  export interface TimeFilter {
    relativeTime?: string;
    startTime?: string;
    endTime?: string;
    // 是否在时间选择器旁显示自动刷新
    showAutoRefresh?: boolean;
    // 是否在时间选择器旁显示手动刷新按钮
    showManualRefresh?: boolean;
  }

  export interface FilterCard {
    // 过滤项来源
    dsSourceId?: string;
    dsTableId?: string;
    fields?: FilterField[];
    // 卡片上是否显示「维度」「指标」「自定义」标签，默认显示
    showDimensionLabel?: boolean;
    showMetricLabel?: boolean;
    showCustomLabel?: boolean;
    // instant-改值立即联动  manual-点击应用后联动
    applyMode?: FilterApplyMode;
    // 卡片上是否显示清空按钮，默认显示
    showClear?: boolean;
  }

  export type TerminalShell = "powershell" | "cmd" | "bash";

  // 终端卡片。命令在本机 shell 里执行
  export interface TerminalCard {
    shell?: TerminalShell;
    powershell?: string;
    cmd?: string;
    bash?: string;
    cwd?: string;
    showTerminal?: boolean;
    terminalPlacement?: "right" | "bottom";
    theme?: "dark" | "light";
    timeout?: number;
  }

  // 代码卡片。不用 Code 这个名字，避免和全局/索引签名撞车
  export interface CodeCard {
    language?: "javascript" | "python";
    javascript?: string;
    python?: string;
    showTerminal?: boolean;
    terminalPlacement?: "right" | "bottom";
    theme?: "dark" | "light";
    // 最近一次 return 的字段，代码里解析不到时给联动出参用
    outKeys?: string[];
  }

  // 分组组件
  export interface Group {
    expand: boolean;
    expandedH?: number;
    box: ItemsBox;
    // 头部样式
    headerStyle: {
      bgColor?: string;
      radius: FrameBorderRadius;
      border: FrameBorder[];
    };
  }
}
