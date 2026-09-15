/*
 * @Author: lazychun
 * @Date: 2026-09-15 11:55:20
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 11:55:20
 */
import React, {
  CSSProperties,
  ReactNode,
  useMemo,
  useRef,
  useEffect,
  useLayoutEffect,
} from "react";
import styles from "./ChartTooltip.less";
import { createPortal } from "react-dom";
import { useSafeState, useDebounceEffect } from "ahooks";
import { When } from "react-if";
import { TooltipContext } from "contexts";
import classNames from "classnames";
import { fatStyle } from "utils";
import { Space } from "antd";

interface MousePosition {
  x: number;
  y: number;
}

interface ChartTooltipProps<T> {
  children: ReactNode;
  tooltipConf?: Block.ChartTooltip;
  hide?: boolean;
  getPopupContainer?: (props: any) => HTMLElement;
  tooltipTitle?: (data: T) => string;
  tooltipFormat: (data: T) => UI.TooltipItem[];
}

interface _ChartTooltipProps<T> extends ChartTooltipProps<T> {
  tooltipConf: Block.ChartTooltip;
  hoverData?: T;
  pos: MousePosition;
  wrap: HTMLElement;
}
// 菜单安全距离
const SAFE_DISTANCE = 20;
const _ChartTooltip = <T,>(props: _ChartTooltipProps<T>) => {
  const {
    tooltipConf,
    hoverData,
    pos,
    tooltipTitle,
    tooltipFormat,
    wrap,
    hide,
  } = props;
  const [tooltipPos, setTPos] = useSafeState<MousePosition>({ x: 0, y: 0 });
  const [viewportSize, setViewportSize] = useSafeState({
    width: document.body.clientWidth,
    height: document.body.clientHeight,
  });

  useEffect(() => {
    const handleResize = () => {
      setViewportSize({
        width: document.body.clientWidth,
        height: document.body.clientHeight,
      });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  // 弹框浮层ref
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const initialAppliedRef = useRef(false);
  const [activeStyle, bShadow, borderColorWidth, borderRadius, paddingStyle] =
    useMemo(() => {
      // 边框阴影
      const boxShadow =
        tooltipConf.boxShadow || "0px 0px 8px 0px rgba(0, 0, 0, 0.2)";
      let bShadow = `${boxShadow}`;
      if (!tooltipConf.showShadow) {
        bShadow = "none";
      }

      // 边配置
      let borderColorWidth: CSSProperties = {};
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
        borderColorWidth.borderLeft = bLeft;
        borderColorWidth.borderTop = bTop;
        borderColorWidth.borderRight = bRight;
        borderColorWidth.borderBottom = bBottom;
      }
      // 圆角配置
      let boarderRadius: CSSProperties = {};
      if (tooltipConf.radius) {
        const radius = fatStyle.getRadiuValues(tooltipConf.radius, 3);
        const bTopLeftRadius = radius.topLeft + "px";
        const bTopRightRadius = radius.topRight + "px";
        const bBottomLeftRadius = radius.bottomLeft + "px";
        const bBottomRightRadius = radius.bottomRight + "px";
        boarderRadius = {
          borderTopLeftRadius: bTopLeftRadius,
          borderTopRightRadius: bTopRightRadius,
          borderBottomLeftRadius: bBottomLeftRadius,
          borderBottomRightRadius: bBottomRightRadius,
        };
      }
      // padding配置
      let paddingStyle: CSSProperties = {};
      if (tooltipConf.padding) {
        const padding = fatStyle.getPaddingValues(
          tooltipConf.padding,
          8,
          2,
          8,
          8,
        );
        paddingStyle = {
          paddingLeft: padding.left,
          paddingRight: padding.right,
          paddingTop: padding.top,
          paddingBottom: padding.bottom,
        };
      }
      const aFontColor = tooltipConf.activeColor || "#172634";
      const aFontFamily = tooltipConf.activeFontFamily;
      const aFontItalic = tooltipConf.activeItalic;
      const aFontBold = tooltipConf.activeBold;
      let activeStyle: CSSProperties = {
        color: aFontColor,
        fontWeight: aFontBold ? 700 : 600,
      };
      if (aFontItalic) {
        activeStyle.fontStyle = "initial";
      }
      if (aFontFamily) {
        activeStyle.fontFamily = aFontFamily;
      }
      return [
        activeStyle,
        bShadow,
        borderColorWidth,
        boarderRadius,
        paddingStyle,
      ];
    }, [tooltipConf]);

  // 图例单项
  const items = useMemo(() => {
    return hoverData ? tooltipFormat(hoverData) : [];
  }, [hoverData]);

  useLayoutEffect(() => {
    if (initialAppliedRef.current) return;
    if (!hoverData || pos.x === 0) return;
    const updatePosImmediate = () => calculateSafeArea(pos.x || 0, pos.y || 0);
    updatePosImmediate();
    initialAppliedRef.current = true;
  }, [pos.x, pos.y, hoverData, wrap, viewportSize]);

  useEffect(() => {
    if (!hoverData) {
      initialAppliedRef.current = false;
    }
  }, [hoverData]);

  useDebounceEffect(
    () => {
      const updatePos = () => calculateSafeArea(pos.x || 0, pos.y || 0);
      requestAnimationFrame(updatePos);
    },
    [pos.x, pos.y, tooltipRef?.current, hoverData, wrap],
    {
      wait: 50,
    },
  );

  // 计算菜单边距安全距离坐标
  function calculateSafeArea(x: number, y: number) {
    const {
      left: boxLeft,
      top: boxTop,
      width,
      height,
    } = props?.wrap?.getBoundingClientRect() || {
      left: 0,
      top: 0,
      width: 0,
      height: 0,
    };
    const sl = props?.wrap?.scrollLeft || 0;
    const st = props?.wrap?.scrollTop || 0;
    // 组件的宽
    const componentsW = tooltipRef?.current?.clientWidth || 0;
    // 组件的高
    const componentsH = tooltipRef?.current?.clientHeight || 0;

    // 浮层位置 兼容边界情况
    let clientWidth = viewportSize.width;
    let clientHeight = viewportSize.height;
    let offsetLeft = 0;
    let offsetTop = 0;
    if (x < clientWidth - componentsW - SAFE_DISTANCE) {
      // 鼠标右侧位置足够 tooltip在鼠标右侧
      offsetLeft = x - boxLeft + SAFE_DISTANCE + sl;

      if (y < clientHeight - componentsH - SAFE_DISTANCE) {
        // 鼠标下侧位置足够 tooltip在下侧
        offsetTop = y - boxTop + SAFE_DISTANCE + st;
      } else {
        // 鼠标下侧位置不够
        if (y - boxTop - componentsH - SAFE_DISTANCE + st > 0) {
          // 鼠标上侧位置足够 tooltip在上侧
          offsetTop = y - boxTop - componentsH - SAFE_DISTANCE + st;
        } else {
          // 上侧下侧位置都不够
          offsetTop = y - boxTop - SAFE_DISTANCE + st;
        }
      }
    } else {
      // 鼠标右侧位置不够 tooltip在鼠标左侧
      if (x - componentsW - boxLeft - SAFE_DISTANCE + sl > 0) {
        // 左侧位置足够
        offsetLeft = x - componentsW - boxLeft - SAFE_DISTANCE + sl;
        if (y < clientHeight - componentsH - SAFE_DISTANCE) {
          // 鼠标下侧位置足够 tooltip在下侧
          offsetTop = y - boxTop + SAFE_DISTANCE + st;
        } else {
          // 鼠标下侧位置不够
          if (y - boxTop - componentsH - SAFE_DISTANCE + st > 0) {
            // 鼠标上侧位置足够 tooltip在上侧
            offsetTop = y - boxTop - componentsH - SAFE_DISTANCE + st;
          } else {
            // 上侧下侧位置都不够
            offsetTop = y - boxTop - SAFE_DISTANCE + st;
          }
        }
      } else {
        // 左侧位置不够 tooltip在鼠标左侧 再判断垂直方向是上侧还是下侧
        offsetLeft = 0;

        if (y < clientHeight - componentsH - SAFE_DISTANCE) {
          // 鼠标下侧位置足够 tooltip在下侧
          offsetTop = y - boxTop + SAFE_DISTANCE + st;
        } else {
          if (y - boxTop - componentsH - SAFE_DISTANCE + st > 0) {
            // 鼠标上侧位置足够 tooltip在上侧
            offsetTop = y - boxTop - componentsH - SAFE_DISTANCE + st;
          } else {
            // 右侧左侧上侧下侧位置都不够
            offsetTop = y - boxTop - SAFE_DISTANCE + st;
          }
        }
      }
    }

    setTPos({
      x: offsetLeft,
      y: offsetTop,
    });
  }

  return (
    <div
      className={classNames(styles.tooltipWrap)}
      ref={tooltipRef}
      style={{
        background: tooltipConf?.bgColor,
        boxShadow: bShadow,
        ...borderColorWidth,
        ...borderRadius,
        ...paddingStyle,
        transform: `translate(${tooltipPos.x}px, ${tooltipPos.y}px)`,
        opacity: hoverData && !hide ? 1 : 0,
        visibility: hoverData && !hide ? "visible" : "hidden",
      }}
    >
      <When condition={!!tooltipTitle && !!hoverData}>
        <div className={styles.tooltipTitle}>
          {hoverData ? tooltipTitle?.(hoverData) : "--"}
        </div>
      </When>
      {items.map((item, index) => {
        return (
          <div key={index} className={styles.tooltipItem}>
            <div className={styles.itemDiv}>
              <span
                className={styles.dot}
                style={{
                  backgroundColor: item.color,
                  display:
                    !item.color || item.color === "none" ? "none" : undefined,
                }}
              />
              <Space size={4}>
                <When condition={item.namePrefix}>
                  <span
                    style={{
                      color: item.namePrefixColor || undefined,
                      fontWeight: item.namePrefixFontWeight || undefined,
                    }}
                  >
                    {item.namePrefix}
                  </span>
                </When>
                <span className={styles.seriesName}>{item.name}</span>
              </Space>
            </div>
            <div className={styles.line} />
            <div className={styles.number}>
              <span style={activeStyle}>{item.value}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// 图表tooltip
const ChartTooltip = <T,>(props: ChartTooltipProps<T>) => {
  const { tooltipConf, getPopupContainer, children } = props;
  // 点击位置
  const [pos, setPos] = useSafeState<MousePosition>({ x: 0, y: 0 });
  const [hoverData, setHoverData] = useSafeState<T>();
  const wrap = useMemo(() => {
    return getPopupContainer ? getPopupContainer(null) : document.body;
  }, []);
  return (
    <TooltipContext.Provider
      value={{
        onSetPos: (x, y) => setPos({ x, y }),
        onSetHoverData: setHoverData,
      }}
    >
      {children}
      <When condition={tooltipConf?.show}>
        {createPortal(
          <div>
            <_ChartTooltip<T>
              {...props}
              tooltipConf={tooltipConf}
              pos={pos}
              wrap={wrap}
              hoverData={hoverData}
            />
          </div>,
          wrap,
        )}
      </When>
    </TooltipContext.Provider>
  );
};

export default ChartTooltip;
