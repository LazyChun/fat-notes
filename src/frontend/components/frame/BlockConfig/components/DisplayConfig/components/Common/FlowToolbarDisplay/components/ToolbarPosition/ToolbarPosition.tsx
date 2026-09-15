import React from "react";
import { Radio } from "antd";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { isNil } from "lodash";

interface ToolbarPositionProps {
  toolbarConf: Block.FlowToolbar;
  onUpdateToolbar: (newToolbar: Block.FlowToolbar) => void;
}

// 展示模式
const ToolbarPosition = (props: ToolbarPositionProps) => {
  const { toolbarConf, onUpdateToolbar } = props;
  const i18n = useI18n();
  const position = toolbarConf?.position || "bottom";
  const isVertical = ["left", "right"].includes(position);
  const handleChange = (position: string) => {
    const isV = ["left", "right"].includes(position);
    const padding = toolbarConf.padding;
    if (
      (isNil(padding.left) &&
        isNil(padding.right) &&
        isNil(padding.top) &&
        isNil(padding.bottom)) ||
      isV === isVertical
    ) {
      onUpdateToolbar({ ...toolbarConf, position });
    } else {
      onUpdateToolbar({
        ...toolbarConf,
        position,
        padding: isV
          ? {
              ...padding,
              top: padding.left,
              right: padding.top,
              bottom: padding.right,
              left: padding.bottom,
            }
          : {
              ...padding,
              left: padding.top,
              top: padding.right,
              right: padding.bottom,
              bottom: padding.left,
            },
      });
    }
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>{i18n.text("common.position")}</DisplayHighLight>
        }
      >
        <Radio.Group
          value={position}
          onChange={(e) => handleChange(e.target.value)}
        >
          <Radio.Button value={"bottom"}>
            <DisplayHighLight>
              {i18n.text("common.position.bottom")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"top"}>
            <DisplayHighLight>
              {i18n.text("common.position.top")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"right"}>
            <DisplayHighLight>
              {i18n.text("common.position.right")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"left"}>
            <DisplayHighLight>
              {i18n.text("common.position.left")}
            </DisplayHighLight>
          </Radio.Button>
        </Radio.Group>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default ToolbarPosition;
