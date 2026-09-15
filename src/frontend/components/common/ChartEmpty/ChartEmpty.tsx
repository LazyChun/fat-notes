/*
 * @Author: lazychun
 * @Date: 2026-09-15 11:52:17
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 11:52:17
 */
import React, { ReactNode, useContext, useMemo } from "react";
import styles from "./ChartEmpty.less";
import { useI18n } from "hooks";
import { BlockFrameContext } from "contexts";
import { When, If, Then, Else } from "react-if";
import classNames from "classnames";

interface ChartEmptyProps {
  children: ReactNode;
  loading: boolean;
  empty: boolean;
  className?: string;
}

const ChartEmpty = (props: ChartEmptyProps) => {
  const { empty, loading, children, className } = props;
  const i18n = useI18n();
  const { panelBg } = useContext(BlockFrameContext);
  const showEmptyText = useMemo(() => {
    return !loading && empty;
  }, [loading, empty]);
  return (
    <div className={classNames(styles.container, className)}>
      {children}
      <When condition={empty && !loading}>
        <div
          className={classNames(styles.empty)}
          style={{ zIndex: 3, background: panelBg }}
        >
          <If condition={showEmptyText}>
            <Then>
              <div className={styles.emptyText}>
                {i18n.text("common.data.empty")}
              </div>
            </Then>
            <Else>
              <div className={styles.loadingText}>
                {i18n.text("common.loading")}
              </div>
            </Else>
          </If>
        </div>
      </When>
      <When condition={loading && empty}>
        <div
          className={classNames(styles.empty)}
          style={{ zIndex: 3, background: panelBg }}
        >
          <div className={styles.loadingText}>
            {i18n.text("common.loading")}
          </div>
        </div>
      </When>
    </div>
  );
};

export default ChartEmpty;
