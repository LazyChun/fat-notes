import React, { useEffect, useRef, useState } from "react";
import styles from "./FatEChart.less";
import ReactECharts, {
  EChartsReactProps,
  EChartsInstance,
  EChartsOption,
} from "echarts-for-react";
import classNames from "classnames";
import { omit } from "lodash";
import { ChartEmpty } from "components";
import useTooltip from "./useTooltip";
import useLegend from "./useLegend";

interface FatEChartProps extends EChartsReactProps {
  loading?: boolean;
  empty?: boolean;
  // 展示事件浮层中
  showingActions?: boolean;
  tooltipConf?: Block.ChartTooltip;
  legend?: Block.Legend;
  legendData?: UI.LegendDataItem[];
  tooltipTitle?: (params: object, ticket: string) => string;
  tooltipForamt?: (params: object, ticket: string) => UI.TooltipItem[];
  legendFormat?: (name: string) => string;
  refreshDeps?: React.DependencyList;
}

interface ChartBox {
  width: number;
  height: number;
}

const ECHART_AUTO_COLOR_KEYS = new Set([
  "color",
  "textBorderColor",
  "backgroundColor",
  "borderColor",
]);

// ECharts 6：文本色 auto 已弃用。itemStyle/lineStyle 上的 auto 仍表示跟随轴线色，不能改。
const replaceDeprecatedAutoColor = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(replaceDeprecatedAutoColor);
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  const source = value as Record<string, unknown>;
  const next: Record<string, unknown> = {};
  Object.keys(source).forEach((key) => {
    const child = source[key];
    if (key === "itemStyle" || key === "lineStyle" || key === "areaStyle") {
      next[key] = child;
      return;
    }
    if (ECHART_AUTO_COLOR_KEYS.has(key) && child === "auto") {
      next[key] = "inherit";
      return;
    }
    next[key] = replaceDeprecatedAutoColor(child);
  });
  return next;
};

// 从 props.style 读取明确的像素尺寸，否则用容器测量值 - AgentCode
const getChartSize = (
  style: React.CSSProperties | undefined,
  box: ChartBox,
): ChartBox => {
  const styleWidth = style?.width;
  const styleHeight = style?.height;
  return {
    width: typeof styleWidth === "number" ? styleWidth : box.width,
    height: typeof styleHeight === "number" ? styleHeight : box.height,
  };
};

// EChart图表基本封装
const FatEChart = (props: FatEChartProps) => {
  const {
    loading,
    empty,
    tooltipConf,
    option,
    tooltipForamt,
    tooltipTitle,
    legend,
    legendFormat,
    legendData,
    showingActions,
    refreshDeps = [],
  } = props;
  const wrapRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<EChartsInstance>(null);
  const [box, setBox] = useState<ChartBox>({ width: 0, height: 0 });
  const tOption = useTooltip({
    tooltipConf,
    option,
    showingActions,
    tooltipForamt,
    tooltipTitle,
    refreshDeps,
  });
  const lOption = useLegend({
    option: tOption,
    legendConf: legend,
    legendFormat,
    legendData,
    refreshDeps,
  });
  const newOption = replaceDeprecatedAutoColor(lOption) as EChartsOption;
  const { width, height } = getChartSize(props.style, box);
  const ready = width > 0 && height > 0;

  // 尺寸归零时 ReactECharts 卸载并 dispose 实例，新实例要等 onChartReady 才写回 ref - AgentCode
  const getAliveChart = (): EChartsInstance | null => {
    const instance = chartRef.current;
    return instance && !instance.isDisposed() ? instance : null;
  };

  // 监听外层容器尺寸。gridstack 完成布局后才会有真实宽高 - AgentCode
  useEffect(() => {
    const node = wrapRef.current;
    if (!node) {
      return;
    }
    let raf = 0;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) {
        return;
      }
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const nextWidth = Math.round(rect.width);
        const nextHeight = Math.round(rect.height);
        setBox((prev) => {
          if (prev.width === nextWidth && prev.height === nextHeight) {
            return prev;
          }
          return { width: nextWidth, height: nextHeight };
        });
      });
    });
    observer.observe(node);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  // 配置变化后写入图表 - AgentCode
  useEffect(() => {
    const eChartInstance = getAliveChart();
    if (!ready || !eChartInstance) {
      return;
    }
    // 过滤后序列会变少。默认 merge 会把上一次的折线留在图上，所以整表替换。
    eChartInstance.setOption(newOption, { notMerge: true });
  }, [ready, JSON.stringify(newOption), ...refreshDeps]);

  // 容器尺寸变化时强制 resize，绕过 echarts-for-react 首次 resize 被跳过的问题 - AgentCode
  useEffect(() => {
    if (!ready) {
      return;
    }
    getAliveChart()?.resize();
  }, [ready, width, height]);

  return (
    // 根包装层：优先使用调用方传入的显式尺寸（如 AutoSizer 提供的像素值），
    // 否则回退为 100%。AutoSizer 的外层容器是 0x0(overflow visible)，
    // 尺寸只通过 props 传递，若内部全部按 100% 布局会塌缩为 0，导致图表无法绘制
    <div style={{ width: "100%", height: "100%", ...props.style }}>
      <ChartEmpty loading={loading} empty={empty}>
        <div ref={wrapRef} className={styles.container}>
          {ready ? (
            <ReactECharts
              className={classNames(styles.chart, props.className)}
              {...omit(props, [
                "loading",
                "empty",
                "option",
                "showingActions",
                "tooltipConf",
                "tooltipTitle",
                "tooltipForamt",
                "legend",
                "legendData",
                "legendFormat",
                "refreshDeps",
                "style",
                "className",
              ])}
              style={{ width, height }}
              option={{}}
              onChartReady={(instance) => {
                chartRef.current = instance;
                instance.setOption(newOption, { notMerge: true });
                instance.resize();
                props.onChartReady?.(instance);
              }}
              shouldSetOption={(
                preProps: FatEChartProps,
                nextProps: FatEChartProps,
              ) => {
                return (
                  JSON.stringify(preProps.option) !==
                    JSON.stringify(nextProps.option) ||
                  preProps.loading !== nextProps.loading ||
                  preProps.empty !== nextProps.empty
                );
              }}
            />
          ) : null}
        </div>
      </ChartEmpty>
    </div>
  );
};

export default FatEChart;
