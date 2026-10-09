import React from "react";
import { Switch } from "antd";
import { useI18n } from "hooks";
import {
  DisplayBox,
  DisplayHighLight,
  useEditTargetUpdate,
  useEditTargetValue,
} from "../../../../Common";
import { FatForm } from "components";

// 展示阴影
const ShowShadow = () => {
  const i18n = useI18n();
  const update = useEditTargetUpdate();
  const showShadow = useEditTargetValue(
    (block) => block?.commonOptions?.showShadow
  );
  const handleChange = (show: boolean) => {
    update("commonOptions.showShadow", show);
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("common.config.display.panel.title.openShadow")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Switch onChange={handleChange} checked={!!showShadow} />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default ShowShadow;
