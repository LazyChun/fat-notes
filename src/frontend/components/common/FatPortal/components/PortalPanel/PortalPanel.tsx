import React, {
  CSSProperties,
  ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import styles from "./PortalPanel.less";
import classNames from "classnames";
import { useClickAway, useDebounceEffect, useSafeState } from "ahooks";
import { isNil } from "lodash";
// 菜单安全距离
const SAFE_DISTANCE_DEFAULT = 20;
interface PortalPanelProps<T> {
  children: ReactNode;
  pos?: UI.Position;
  wrap: HTMLElement;
  safeDistance?: number;
  selectedData?: T;
  show?: boolean;
  wrapClassName?: string;
  onClose?: () => void;
  showAnimation?: boolean;
  panelStyle?: CSSProperties;
}

const PortalPanel = <T,>(props: PortalPanelProps<T>) => {
  const {
    children,
    pos,
    wrap,
    safeDistance,
    selectedData,
    show,
    wrapClassName,
    panelStyle,
    onClose,
    showAnimation,
  } = props;
  const [pPos, setPPos] = useSafeState<UI.Position | null>(null);
  const SAFE_DISTANCE = isNil(safeDistance)
    ? SAFE_DISTANCE_DEFAULT
    : safeDistance;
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
  const pRef = useRef<HTMLDivElement | null>(null);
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
    const componentsW = pRef?.current?.clientWidth || 0;
    // 组件的高
    const componentsH = pRef?.current?.clientHeight || 0;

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

    setPPos({
      x: offsetLeft,
      y: offsetTop,
    });
  }
  const initialAppliedRef = useRef(false);

  useLayoutEffect(() => {
    if (initialAppliedRef.current) return;
    if (!selectedData || pos.x === 0) return;
    const updatePosImmediate = () => calculateSafeArea(pos.x || 0, pos.y || 0);
    updatePosImmediate();
    initialAppliedRef.current = true;
  }, [pos.x, pos.y, selectedData, wrap, viewportSize]);

  useEffect(() => {
    if (!selectedData) {
      initialAppliedRef.current = false;
      setPPos(null);
    }
  }, [selectedData]);

  useDebounceEffect(
    () => {
      const updatePos = () => calculateSafeArea(pos.x || 0, pos.y || 0);
      requestAnimationFrame(updatePos);
    },
    [pos.x, pos.y, pRef?.current, selectedData, wrap],
    {
      wait: 50,
    }
  );

  useClickAway(() => {
    onClose?.();
  }, [pRef]);

  return (
    <div
      ref={pRef}
      className={classNames(
        styles.container,
        { [styles.transformAnimation]: showAnimation },
        wrapClassName
      )}
      style={{
        transform: pPos ? `translate(${pPos.x}px, ${pPos.y}px)` : "none",
        opacity: show && pPos ? 1 : 0,
        visibility: show && pPos ? "visible" : "hidden",
        ...panelStyle,
      }}
    >
      {children}
    </div>
  );
};

export default PortalPanel;
