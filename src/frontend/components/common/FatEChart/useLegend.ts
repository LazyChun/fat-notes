import { EChartsOption } from "echarts-for-react";
import { useMemo } from "react";

interface UseLegendProps {
  option: EChartsOption;
  legendConf?: Block.Legend;
  legendFormat?: (name: string) => string;
  legendData?: UI.LegendDataItem[];
  refreshDeps?: React.DependencyList;
}

// 图表图例配置
const useLegend = (props: UseLegendProps) => {
  const { option, legendConf, legendFormat, legendData, refreshDeps } = props;
  // 图例配置
  const legend = useMemo(() => {
    const position = legendConf?.position;
    if (!legendConf && option.legend) {
      return option.legend;
    }
    if (!legendConf || position === "none") {
      return { show: false };
    }
    const markGraphType = legendConf.markGraphType || "dot";
    const markAlign = legendConf.markAlign || "left";
    const orient = legendConf.orient || "horizontal";
    // 图例位置配置
    let postionConf: { [key: string]: string | number } = {};
    switch (position) {
      case "bottom":
        postionConf["bottom"] = "bottom";
        postionConf["left"] = "center";
        break;
      case "top":
        postionConf["top"] = "top";
        postionConf["left"] = "center";
        break;
      case "left":
        postionConf["left"] = "left";
        postionConf["top"] = "center";
        break;
      case "right":
        postionConf["right"] = "right";
        postionConf["top"] = "center";
        break;
      case "bottomLeft":
        postionConf["bottom"] = "bottom";
        postionConf["left"] = "left";
        break;
      case "bottomRight":
        postionConf["bottom"] = "bottom";
        postionConf["right"] = "right";
        break;
      case "topLeft":
        postionConf["top"] = "top";
        postionConf["left"] = "left";
        break;
      case "topRight":
        postionConf["top"] = "top";
        postionConf["right"] = "right";
        break;
    }
    // 图例位置配置
    let iconConf: { [key: string]: string | number | object } = {};
    iconConf["itemWidth"] = 10;
    iconConf["itemHeight"] = 10;
    switch (markGraphType) {
      case "dot":
        iconConf["icon"] = "circle";
        break;
      case "circle":
        iconConf["icon"] = "emptyCircle";
        break;
      case "rectangle":
        iconConf["icon"] = "rect";
        iconConf["itemWidth"] = 20;
        break;
      case "roundRectangle":
        iconConf["icon"] = "roundRect";
        iconConf["itemWidth"] = 20;
        break;
      case "emptyRect":
        iconConf["icon"] = markGraphType;
        iconConf["itemWidth"] = 20;
        break;
      case "emptyRoundRect":
        iconConf["icon"] = markGraphType;
        iconConf["itemWidth"] = 20;
        break;
      default:
        iconConf["icon"] = markGraphType;
    }

    return {
      show: true,
      orient,
      align: markAlign,
      ...postionConf,
      ...iconConf,
      formatter: legendConf?.hideText ? () => "" : legendFormat,
      data: legendData,
      textStyle: {
        color: legendConf?.textColor || "#333",
        fontStyle: legendConf?.textItalic ? "italic" : "normal",
        fontWeight: legendConf?.textBold ? "bold" : "normal",
      },
    };
  }, [option, legendConf, legendData, ...refreshDeps]);
  option.legend = legend;
  return option;
};

export default useLegend;
