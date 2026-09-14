namespace Action {
  export interface OpenSelected {
    visible: boolean;
    posX: number;
    posY: number;
    blockW: number;
    blockH: number;
    data?: ActionData;
  }

  export interface ActionData {
    startTime: string;
    endTime: string;
    // 点时间范围
    startTimestamp: string;
    endTimestamp: string;
    // 序列id
    serieId: string;
    // 指标值
    mValue: number;
    // 展示指标值 (包括单位的)
    dValue?: string;
    // 指标值单位
    mUnit: string;
    // 时间值
    xValue?: number;
    // 维度值
    dimensions?: Query.FieldDimension[];
    // 下钻维度
    drillDimensions?: DrillDimension[];
  }

  export interface DrillDimension {
    dsColId: string;
    name: string;
  }

  export interface ParamsItem {
    label: string;
    value: string;
    desc: string;
  }

  export interface LinkLineOption {
    blockId: string;
    blockName: string;
    blockType: string;
    linkLineId: string;
  }
}
