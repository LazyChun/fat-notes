import React from "react";
import styles from "./GroupDisplay.less";
import classNames from "classnames";
import { ColorSelector, FatForm } from "components";
import {
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
  BlockName,
  PanelDisplay,
  ShowCount,
  BoxBordersRadius,
  BoxBordersWidth,
} from "../Common";
import { useI18n } from "hooks";
import { Space } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const GroupDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const headerBgColor = useAppSelector(
    (state) =>
      state.blockEdit.currentBlock?.options?.group?.headerStyle?.bgColor,
  );

  const handleChangeHeaderBgColor = (color: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.group.headerStyle.bgColor",
        value: color,
      }),
    );
  };

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <ShowCount />
        </FatForm>
      </DisplayCollapse>

      <DisplayCollapse title={i18n.text("block.group.headerStyle")}>
        <FatForm style={{ marginTop: 16 }}>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.config.display.panel.backgroundColor")}
                </DisplayHighLight>
              }
            >
              <Space>
                <ColorSelector
                  value={headerBgColor}
                  onSelect={handleChangeHeaderBgColor}
                  type={"textBg"}
                />
              </Space>
            </FatForm.Item>
          </DisplayBox>
          <BoxBordersRadius radiusPath={"group.headerStyle.radius"} />
          <BoxBordersWidth borderPath="group.headerStyle.border" />
        </FatForm>
      </DisplayCollapse>

      <PanelDisplay hideTitleAlign={true} />
    </div>
  );
};

export default GroupDisplay;
