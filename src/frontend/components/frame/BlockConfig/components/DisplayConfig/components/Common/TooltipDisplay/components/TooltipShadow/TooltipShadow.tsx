import React from "react";
import { Form, Switch } from "antd";
import { useI18n } from "hooks";
import {
  DisplayBox,
  DisplayHighLight,
  useEditTargetUpdate,
  useEditTargetValue,
} from "../../../../Common";

const TooltipShadow = () => {
  const i18n = useI18n();
  const update = useEditTargetUpdate();
  const showShadow = useEditTargetValue(
    (block) => block?.commonOptions?.tooltip?.showShadow
  );
  const handleChange = (show: boolean) => {
    update("commonOptions.tooltip.showShadow", show);
  };
  return (
    <DisplayBox>
      <Form.Item
        label={
          <DisplayHighLight>
            {i18n.text("common.config.display.panel.title.openShadow")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Switch onChange={handleChange} checked={!!showShadow} />
      </Form.Item>
    </DisplayBox>
  );
};

export default TooltipShadow;
