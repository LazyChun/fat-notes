import React, {
  CSSProperties,
  DependencyList,
  ReactNode,
  useMemo,
} from "react";
import { PortalPanel } from "./components";
import { createPortal } from "react-dom";

interface FatPortalProps<T> {
  children: ReactNode;
  show: boolean;
  pos?: UI.Position;
  // 关闭弹框
  onClose: () => void;
  getPopupContainer?: (props: any) => HTMLElement;
  wrapClassName?: string;
  panelStyle?: CSSProperties;
  selectedData?: T;
  safeDistance?: number;
  showAnimation?: boolean;
  renderPanel: (selectedData: T) => ReactNode;
  panelDeps: DependencyList;
}

const FatPortal = <T,>(props: FatPortalProps<T>) => {
  const {
    children,
    show,
    pos,
    getPopupContainer,
    wrapClassName,
    safeDistance,
    selectedData,
    panelStyle,
    showAnimation,
    renderPanel,
    onClose,
    panelDeps,
  } = props;
  const wrap = useMemo(() => {
    return getPopupContainer ? getPopupContainer(null) : document.body;
  }, []);

  const customPanel = useMemo(() => {
    return renderPanel(selectedData);
  }, [selectedData, ...panelDeps]);

  return (
    <>
      {children}
      {show
        ? createPortal(
            <div>
              <PortalPanel<T>
                show={show}
                pos={pos}
                wrap={wrap}
                safeDistance={safeDistance}
                wrapClassName={wrapClassName}
                selectedData={selectedData}
                onClose={onClose}
                showAnimation={showAnimation}
                panelStyle={panelStyle}
              >
                {customPanel}
              </PortalPanel>
            </div>,
            wrap
          )
        : null}
    </>
  );
};

export default FatPortal;
