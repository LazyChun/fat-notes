import React from "react";
import { useAppSelector, useAppDispatch } from "reducers/store";
import {
  DisplayMulitHighLightInput,
  DisplayBox,
  DisplayHighLight,
} from "../../../index";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { useI18n } from "hooks";
import { FatForm } from "components";

interface TitleHighLightProps {}

const TitleHighLight = (props: TitleHighLightProps) => {
  const i18n = useI18n();
  const items = useAppSelector(
    (state) =>
      state.blockEdit.currentBlock?.commonOptions?.titleHighLight || []
  );
  const dispatch = useAppDispatch();
  const handleChange = (items: UI.HighLightText[]) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.titleHighLight",
        value: items,
      })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        colon={false}
        label={
          <DisplayHighLight>
            {i18n.text("common.config.display.panel.title.highlight")}
          </DisplayHighLight>
        }
      >
        <DisplayMulitHighLightInput items={items} onChange={handleChange} />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default TitleHighLight;
