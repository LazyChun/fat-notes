import React, { useContext } from "react";
import styles from "./OptionsHeader.less";
import classNames from "classnames";
import { Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { Space } from "antd";
import { QueryContext } from "../../../query";
import { When } from "react-if";

interface OptionsHeaderProps {
  open: boolean;
  onOpen: (open: boolean) => void;
}

// 选项头部
const OptionsHeader = (props: OptionsHeaderProps) => {
  const { open, onOpen } = props;
  const { query } = useContext(QueryContext);
  const i18n = useI18n();

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.icon)}>
        {open ? (
          <Icon
            size={14}
            onClick={() => onOpen(false)}
            type={IconType.CHEVRON_DOWN}
          />
        ) : (
          <Icon
            size={14}
            onClick={() => onOpen(true)}
            type={IconType.CHEVRON_RIGHT}
          />
        )}
      </div>
      <Space size={16}>
        <div className={classNames(styles.title)}>
          {i18n.text("query.options.title")}
        </div>
        <When condition={!open}>
          <Space size={16}>
            <div className={classNames(styles.label)}>
              {i18n.text("query.options.minStep")}:
              {query.dataConfig?.interval
                ? `${query.dataConfig?.interval}${
                    query.dataConfig?.intervalUnit || "s"
                  }`
                : i18n.text("query.options.minStep.placeholder")}
            </div>
            <div className={classNames(styles.label)}>
              {i18n.text("query.options.type")}:
              {i18n.text(
                "query.options.type." + (query.dataConfig?.queryType || "range")
              )}
            </div>
          </Space>
        </When>
      </Space>
    </div>
  );
};

export default OptionsHeader;
