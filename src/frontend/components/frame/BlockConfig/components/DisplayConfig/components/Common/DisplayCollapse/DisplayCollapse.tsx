import React, { ReactNode, useEffect } from "react";
import styles from "./DisplayCollapse.less";
import classNames from "classnames";
import { Icon } from "components";
import { IconType } from "enums";
import { DisplayBox, DisplayHighLight } from "../";
import { useSafeState } from "ahooks";
import { useAppSelector } from "reducers/store";
import { Divider } from "antd";

interface DisplayCollapseProps {
  title: string;
  // 默认开启方式
  defaultExpand?: boolean;
  children: ReactNode;
}

// 折叠面板
const DisplayCollapse = (props: DisplayCollapseProps) => {
  const { title, children, defaultExpand = true } = props;
  const [expand, setExpand] = useSafeState(defaultExpand);
  const searchValue = useAppSelector(
    (state) => state.blockEdit.optionsSearchValue
  );
  useEffect(() => {
    if (searchValue) {
      setExpand(true);
    }
  }, [!!searchValue]);
  return (
    <DisplayBox className={classNames(styles.container)}>
      <Divider style={{ margin: "4px 0px" }} />
      <div className={classNames(styles.header)}>
        <div className={styles.left}>
          <div className={styles.iconWrap}>
            <Icon
              size={16}
              type={expand ? IconType.CHEVRON_DOWN : IconType.CHEVRON_RIGHT}
              onClick={() => setExpand(!expand)}
              button
              disabled={!!searchValue}
            />
          </div>
          <DisplayHighLight className={styles.title}>{title}</DisplayHighLight>
        </div>
      </div>
      <div className={classNames(styles.content, { [styles.expand]: expand })}>
        {children}
      </div>
    </DisplayBox>
  );
};

export default DisplayCollapse;
