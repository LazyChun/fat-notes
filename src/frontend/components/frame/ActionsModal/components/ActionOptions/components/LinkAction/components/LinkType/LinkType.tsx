import React from "react";
import styles from "./LinkType.less";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { Select } from "antd";

interface LinkTypeProps {
  linkType: string;
  onSelectType: (type: string) => void;
}

const LinkType = (props: LinkTypeProps) => {
  const { linkType, onSelectType } = props;
  const i18n = useI18n();
  return (
    <FatForm.Item label={i18n.text("action.link.type.title")}>
      <Select
        style={{ width: 240 }}
        value={linkType}
        onSelect={(v) => onSelectType(v)}
      >
        <Select.Option value={"menu"}>
          {i18n.text("action.link.type.menu")}
        </Select.Option>
        <Select.Option value={"url"}>
          {i18n.text("action.link.type.url")}
        </Select.Option>
      </Select>
    </FatForm.Item>
  );
};

export default LinkType;
