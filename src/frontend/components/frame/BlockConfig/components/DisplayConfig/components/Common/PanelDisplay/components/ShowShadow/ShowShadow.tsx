import React from "react";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Switch } from "antd";
import { useI18n } from "hooks";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { FatForm } from "components";

// 展示阴影
const ShowShadow = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const showShadow = useAppSelector(
    (state) => state.blockEdit?.currentBlock?.commonOptions?.showShadow
  );
  const handleChange = (show: boolean) => {
    dispatch(
      onUpdateEditBlock({ path: "commonOptions.showShadow", value: show })
    );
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
