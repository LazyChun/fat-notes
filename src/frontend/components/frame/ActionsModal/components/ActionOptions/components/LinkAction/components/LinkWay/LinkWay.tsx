import React from "react";
import styles from "./LinkWay.less";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { Radio } from "antd";

interface LinkWayProps {
  displayWay: string;
  onSelectDisplayWay: (way: string) => void;
}

const LinkWay = (props: LinkWayProps) => {
  const i18n = useI18n();
  const { displayWay, onSelectDisplayWay } = props;
  return (
    <FatForm.Item label={i18n.text("action.link.linkWay")}>
      <Radio.Group
        value={displayWay}
        onChange={(e) => onSelectDisplayWay(e.target.value)}
      >
        <Radio value={"inBrowser"}>
          {i18n.text("action.link.linkWay.inBrowser")}
        </Radio>
        <Radio value={"newPage"}>
          {i18n.text("action.link.linkWay.newPage")}
        </Radio>
        <Radio value={"currentPage"}>
          {i18n.text("action.link.linkWay.currentPage")}
        </Radio>
        <Radio value={"drawer"}>{i18n.text("action.link.linkWay.draw")}</Radio>
        <Radio value={"modal"}>{i18n.text("action.link.linkWay.modal")}</Radio>
      </Radio.Group>
    </FatForm.Item>
  );
};

export default LinkWay;
