import React, { ReactNode, useContext, useMemo } from "react";
import { ErrorFallBack, FrameTitle, EventTags, Slots } from "./components";
import styles from "./BlockFrame.less";
import classNames from "classnames";
import { ErrorBoundary } from "react-error-boundary";
import { block } from "utils";
import { BlockFrameContext, BlockContext } from "contexts";
import { useSafeState } from "ahooks";
import { When } from "react-if";

interface BlockFrameProps {
  children: ReactNode;
  // 组件数据
  item: Block.Item;
  // 是否是配置状态
  inConfig?: boolean;
  // 隐藏名称
  hideName?: boolean;
  // 是否可移动
  unmovable?: boolean;
}

// 组件Frame
const BlockFrame = (props: BlockFrameProps) => {
  const {
    children,
    item,
    inConfig,
    hideName,
    unmovable: propUnmovable,
  } = props;
  const panelStyle = useMemo(() => {
    return block.getPanelStyle(item);
  }, [$.toKey(item.commonOptions)]);
  const showTitle = !hideName && item.showTitle;
  const hideRelateLabel = item.commonOptions?.hideRelateLabel;
  // 是否是布局组件
  const layoutWidget = useMemo(() => {
    return block.isLayoutBlock(item.type);
  }, [item.type]);
  const [loading, setLoading] = useSafeState(false);
  const { readonly } = useContext(BlockContext);
  const unmovable = useMemo(() => {
    if (propUnmovable) {
      return propUnmovable;
    }
    return readonly;
  }, [propUnmovable, readonly]);
  return (
    <BlockFrameContext.Provider
      value={{ panelBg: panelStyle.backgroundColor, setLoading, loading }}
    >
      <div
        key={item.id}
        className={classNames(styles.container, {
          [styles.hasName]: showTitle,
          [styles.layoutWidget]: layoutWidget,
        })}
        style={panelStyle}
      >
        <When condition={loading}>
          <div className={styles.loadingWrap}>
            <div className={styles.loadingBar} />
          </div>
        </When>
        <When condition={!readonly}>
          <Slots bConfig={item} inConfig={inConfig} />
        </When>
        {!showTitle && inConfig ? null : (
          <FrameTitle
            item={item}
            hideName={hideName}
            unmovable={unmovable}
            inConfig={inConfig}
          />
        )}
        {hideRelateLabel ? null : (
          <EventTags bConfig={item} inConfig={!!inConfig} />
        )}
        <ErrorBoundary FallbackComponent={ErrorFallBack}>
          {children}
        </ErrorBoundary>
      </div>
    </BlockFrameContext.Provider>
  );
};

export default BlockFrame;
