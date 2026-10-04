import { EChartsOption } from "echarts-for-react";
import { useMemo } from "react";
import { fatStyle } from "utils";

const TOOLTIP_HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

// 转义写入 Tooltip HTML 的动态文本，避免系列名里的特殊字符打乱结构
const escapeTooltipHtml = (value: unknown): string =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (character) => TOOLTIP_HTML_ENTITIES[character],
  );

interface UseTooltipProps {
  tooltipConf?: Block.ChartTooltip;
  option: EChartsOption;
  showingActions?: boolean;
  tooltipForamt: (params: object, ticket: string) => UI.TooltipItem[];
  tooltipTitle?: (params: object, ticket: string) => string;
  refreshDeps?: React.DependencyList;
}

// 图表tooltip
const useTooltip = (props: UseTooltipProps) => {
  const {
    tooltipConf,
    option,
    tooltipForamt,
    tooltipTitle,
    showingActions,
    refreshDeps,
  } = props;
  const tooltip = useMemo(() => {
    if (!tooltipConf) {
      return { show: false };
    }
    // 边框阴影
    const boxShadow =
      tooltipConf.boxShadow || "0px 0px 8px 0px rgba(0, 0, 0, 0.2)";
    let bShadow = `box-shadow:${boxShadow};`;
    if (!tooltipConf.showShadow) {
      bShadow = "";
    }

    // 背景色
    const background = tooltipConf?.bgColor
      ? `background:${tooltipConf?.bgColor};`
      : "";
    // 边配置
    let borderColorWidth = "";
    if (tooltipConf.border) {
      const border = fatStyle.getBorderValues(tooltipConf.border, {
        width: 1,
        color: "#d3d8df",
        position: "all",
        id: "default",
      });
      const bLeft = `${border.left.with}px solid ${border.left.color}`;
      const bTop = `${border.top.with}px solid ${border.top.color}`;
      const bRight = `${border.right.with}px solid ${border.right.color}`;
      const bBottom = `${border.bottom.with}px solid ${border.bottom.color}`;
      borderColorWidth = `border-left:${bLeft}; border-top:${bTop}; border-right:${bRight}; border-bottom:${bBottom}; `;
    }

    // 圆角配置
    let boarderRadius = "";
    if (tooltipConf.radius) {
      const radius = fatStyle.getRadiuValues(tooltipConf.radius, 3);
      const bTopLeftRadius = radius.topLeft + "px";
      const bTopRightRadius = radius.topRight + "px";
      const bBottomLeftRadius = radius.bottomLeft + "px";
      const bBottomRightRadius = radius.bottomRight + "px";
      boarderRadius = `border-top-left-radius:${bTopLeftRadius}; border-top-right-radius:${bTopRightRadius}; border-bottom-left-radius:${bBottomLeftRadius}; border-bottom-right-radius:${bBottomRightRadius}; `;
    }
    const aFontColor = tooltipConf.activeColor || "#172634";
    const aFontFamily = tooltipConf.activeFontFamily;
    const aFontItalic = tooltipConf.activeItalic;
    const aFontBold = tooltipConf.activeBold;
    let activeStyle = `color:${aFontColor}; font-weight:${
      aFontBold ? 700 : 600
    };`;
    if (aFontItalic) {
      activeStyle += ` font-style:italic;`;
    }
    if (aFontFamily) {
      activeStyle += ` font-family:${aFontFamily};`;
    }
    let paddingStyle = "";
    if (tooltipConf.padding) {
      const padding = fatStyle.getPaddingValues(
        tooltipConf.padding,
        8,
        2,
        8,
        8,
      );
      paddingStyle = `padding:${padding.top}px ${padding.right}px ${padding.bottom}px ${padding.left}px;`;
    }
    return {
      ...option.tooltip,
      show: !showingActions && tooltipConf.show,
      backgroundColor: "transparent",
      borderColor: "transparent",
      padding: 0,
      appendToBody: true,
      enterable: true,
      extraCssText: "box-shadow: none; z-index: 10000000;",
      formatter: (params: Object, ticket: string) => {
        const tooltipItems = tooltipForamt?.(params, ticket) || [];
        const fTitle = tooltipTitle
          ? `<div class="tooltipTitle">${escapeTooltipHtml(
              tooltipTitle(params, ticket),
            )}</div>`
          : "";
        // join 必须传空串。默认分隔符是逗号，会作为文本节点插在每行之间
        const items = tooltipItems
          .map((item) => {
            return `<div class="tooltipItem">
                     <div class="itemDiv" style="${activeStyle}">
                          <span class="dot" style="background-color:${escapeTooltipHtml(
                            item.color,
                          )};"></span>
                          <span class="seriesName">${escapeTooltipHtml(
                            item.name,
                          )}</span>
                        </div>
                     <div class="line"></div>
                     <div class="number">
                       <span style="${activeStyle}">${escapeTooltipHtml(
                         item.value,
                       )}</span>
                     </div>
                  </div>`;
          })
          .join("");
        return `<div class="chartTooltip" style="width:100%; height:100%; ${background} ${bShadow} ${borderColorWidth} ${boarderRadius} ${paddingStyle}"  >
               ${fTitle}
              ${items}
          </div>
          `;
      },
    };
  }, [tooltipConf, showingActions, ...refreshDeps]);
  option.tooltip = tooltip;
  return option;
};

export default useTooltip;
