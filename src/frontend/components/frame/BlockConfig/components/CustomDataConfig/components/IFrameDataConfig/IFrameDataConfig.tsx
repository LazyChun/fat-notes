import React from "react";
import { FatForm } from "components";
import { Input } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const IFrameDataConfig = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const iframeConf = useAppSelector(
    (state) => state.blockEdit.currentBlock.options?.iframe
  );
  const handleChange = (v: string) => {
    dispatch(onUpdateEditBlock({ path: "options.iframe.url", value: v }));
  };
  return (
    <FatForm>
      <FatForm.Item label={i18n.text("block.iframe.url.title")}>
        <Input
          value={iframeConf?.url}
          placeholder={i18n.text("block.iframe.url.placeholder")}
          onChange={(e) => handleChange(e.target.value)}
        />
      </FatForm.Item>
    </FatForm>
  );
};

export default IFrameDataConfig;
