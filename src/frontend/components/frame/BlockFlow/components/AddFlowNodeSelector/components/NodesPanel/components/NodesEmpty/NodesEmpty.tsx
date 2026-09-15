import React, { ReactNode, useMemo, useRef } from "react";
import styles from "./NodesEmpty.less";
import { When } from "react-if";
import { Empty } from "antd";
import { useI18n } from "hooks";
import { useSize } from "ahooks";

interface NodesEmptyProps {
  children: ReactNode;
}

const NodesEmpty = (props: NodesEmptyProps) => {
  const { children } = props;
  const i18n = useI18n();
  const ref = useRef(null);
  const size = useSize(ref);
  const empty = useMemo(() => {
    const groupEles = document.getElementsByClassName("nodes_group");
    return groupEles.length === 0;
  }, [children, size]);
  return (
    <div className={styles.container} ref={ref}>
      <div className={styles.contentWrap}>{children}</div>
      <When condition={empty}>
        <div className={styles.emptyWrap}>
          <Empty description={i18n.text("block.flow.node.search.emptyHint")} />
        </div>
      </When>
    </div>
  );
};

export default NodesEmpty;
