namespace Filter {
  export type OperatorType =
    | "equal"
    | "notEqual"
    | "largerThanEqual"
    | "lessThanEqual"
    | "largerThan"
    | "lessThan"
    | "contain"
    | "notContain"
    | "between"
    | string;

  export type InputType =
    | "text"
    | "searchText"
    | "number"
    | "rangeNumber"
    | "date"
    | "rangeDate"
    | "mulitSelector"
    | "selector";

  export interface SelectOption {
    value: string;
    label: React.ReactNode;
  }

  export interface DisplayCol {
    dataIndex: string;
    title: ((value: string) => React.ReactNode) | React.ReactNode;
  }

  export interface Pagination {
    // 数据查询路径
    queryUrl: string;
    // 查询传参
    queryParams?: object;
    // 过滤器placeholder
    searchPlaceholder?: string;
    // 展示的key 如果为复数，则选择器为table
    displayCols?: DisplayCol[];
    // 如果pageSize 为空，则全查
    pageSize?: number;
    // 反显url 如果分页，需要配置反选url
    displayUrl?: string;
    // 反选参数
    displayParams?: object;
    // 默认为"ID"
    rowKey?: string;
  }

  export interface Operator {
    // 操作符类型
    type: OperatorType;
    // 输入框形态
    inputType: InputType;
    // 日期格式 默认为秒  inputType 为date或dateRange时有效
    dateFormat?: "year" | "month" | "day" | "hour" | "minute" | "second";
  }

  // 过滤选项
  export interface Option {
    // 查询key
    keyword: string;
    label: React.ReactNode;
    // 可用操作符
    operators: Operator[];
    // 操作选项
    selectOptions?: SelectOption[];
    // 分页配置
    pagination?: Pagination;
  }

  // 过滤item
  export interface Item extends Block.Filter {
    id: string;
    // 过滤key
    keyword?: string;
    // 值
    value?: string;
    // 操作符
    operator?: OperatorType;
  }
}
