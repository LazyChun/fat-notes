import React from "react";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Form, Switch } from "antd";
import { useI18n } from "hooks";
import { DisplayBox, DisplayHighLight } from "../../../../Common";

const TooltipShadow = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const showShadow = useAppSelector(
    (state) =>
      state.blockEdit?.currentBlock?.commonOptions?.tooltip?.showShadow
  );
  const handleChange = (show: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.tooltip.showShadow",
        value: show,
      })
    );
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
