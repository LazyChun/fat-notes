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

// 避免 selector 每次返回新数组，触发 react-redux 引用不稳定警告 - AgentCode
const EMPTY_TITLE_HIGHLIGHTS: UI.HighLightText[] = [];

const TitleHighLight = (props: TitleHighLightProps) => {
  const i18n = useI18n();
  const items = useAppSelector(
    (state) =>
      state.blockEdit.currentBlock?.commonOptions?.titleHighLight ??
      EMPTY_TITLE_HIGHLIGHTS,
  );
  const dispatch = useAppDispatch();
  const handleChange = (items: UI.HighLightText[]) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.titleHighLight",
        value: items,
      }),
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
