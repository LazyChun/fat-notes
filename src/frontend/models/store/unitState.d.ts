namespace UnitState {
  export interface Value {
    // 查询值
    searchValue?: string;
    // 所有单位
    units: Unit[];
    // 单位行
    unitLines: UnitLine[];
    // 展示单位弹框
    showModal: boolean;
    // 保存加载状态
    loading: boolean;
  }

  // 单位线
  export interface UnitLine {
    id: string;
    // 单位类别
    category: string;
    // 单位集合
    units: Unit[];
  }

  // 单位
  export interface Unit {
    id: string;
    type: string;
    name?: string;
    placeValue?: number;
    nextUnitId: string;
    description?: string;
    category: string;
  }
}
namespace Unit {
  export interface ConvertOptions {
    // 英文单位
    enUnit?: boolean;
    // 精度
    precision?: number;
    // 大数据转换
    numberConversion?: boolean;
    // 是否自动进位
    autoCarryOverOfUnits?: boolean;
    // 单位与数字之间的分割符号
    unitSplit?: string;
  }

  export type ConvertStrFnc = (
    value: number,
    unitId: string,
    options?: ConvertOptions,
  ) => string;
}
