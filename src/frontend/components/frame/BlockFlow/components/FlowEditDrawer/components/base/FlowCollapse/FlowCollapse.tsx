import React, { ReactNode, useEffect } from "react";
import styles from "./FlowCollapse.less";
import classNames from "classnames";
import { useSafeState } from "ahooks";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { When } from "react-if";
import { Space } from "antd";
import { InfoCircleOutlined } from "@ant-design/icons";

interface FlowCollapseProps {
  title: ReactNode;
  hint?: string;
  // 默认开启方式
  defaultExpand?: boolean;
  children: ReactNode;
  // 标题尾部区域
  suffix?: ReactNode;
  clazzName?: string;
  noExpand?: boolean;
}

const FlowCollapse = (props: FlowCollapseProps) => {
  const {
    children,
    title,
    defaultExpand = true,
    suffix,
    clazzName,
    hint,
    noExpand = false,
  } = props;
  const [expand, setExpand] = useSafeState(defaultExpand);
  const handleSuffixClick = () => {
    if (!expand) {
      setExpand(true);
    }
  };
  useEffect(() => {
    setExpand(defaultExpand);
  }, [defaultExpand]);
  return (
    <div className={classNames(styles.container, clazzName)}>
      <div className={classNames(styles.header)}>
        <div className={styles.left}>
          <div className={styles.iconWrap}>
            <When condition={!noExpand}>
              <Icon
                size={16}
                type={expand ? IconType.CHEVRON_DOWN : IconType.CHEVRON_RIGHT}
                onClick={() => setExpand(!expand)}
                button
              />
            </When>
          </div>
          <div className={styles.title}>
            <Space>
              {title}
              <When condition={!!hint}>
                <Tip text={hint}>
                  <InfoCircleOutlined />
                </Tip>
              </When>
            </Space>
          </div>
        </div>
        <When condition={!!suffix}>
          <div
            onClick={() => handleSuffixClick()}
            className={classNames(styles.right)}
          >
            {suffix}
          </div>
        </When>
      </div>
      <div className={classNames(styles.content, { [styles.expand]: expand })}>
        {children}
      </div>
    </div>
  );
};

export default FlowCollapse;
