import React from "react";
import {
  DisplayBox,
  DisplayHighLight,
  useEditTargetUpdate,
  useEditTargetValue,
} from "../../../../Common";
import { useI18n } from "hooks";
import { FatForm } from "components";
import classNames from "classnames";
import styles from "./TooltipTypeSelector.less";
import { Space, Select } from "antd";
import { ColorSelector } from "components";

const TooltipTypeSelector = () => {
  const i18n = useI18n();
  const update = useEditTargetUpdate();
  // 背景色
  const bgColor = useEditTargetValue(
    (block) => block?.commonOptions?.tooltip?.bgColor
  );
  // 类型
  const tooltipType = useEditTargetValue(
    (block) => block?.commonOptions?.tooltip?.type
  );
  // 更新背景色
  const handleChangeBgColor = (color: string) => {
    update("commonOptions.tooltip.bgColor", color);
  };
  // 更新类型
  const handleChangeType = (type: string) => {
    update("commonOptions.tooltip.type", type);
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <FatForm.Item
        label={<DisplayHighLight>{i18n.text("common.type")}</DisplayHighLight>}
      >
        <Space>
          <DisplayHighLight
            text={i18n.text("block.config.display.tooltip.type.placeholder")}
          >
            <Select
              style={{ minWidth: 98 }}
              placeholder={i18n.text(
                "block.config.display.tooltip.type.placeholder"
              )}
              value={tooltipType}
              onSelect={(v) => handleChangeType(v)}
            >
              <Select.Option value={"all"}>
                <DisplayHighLight>
                  {i18n.text("block.config.display.tooltip.type.all")}
                </DisplayHighLight>
              </Select.Option>
              <Select.Option value={"one"}>
                <DisplayHighLight>
                  {i18n.text("block.config.display.tooltip.type.focus")}
                </DisplayHighLight>
              </Select.Option>
            </Select>
          </DisplayHighLight>
          <ColorSelector
            value={bgColor}
            onSelect={handleChangeBgColor}
            recommend="tooltip.bg"
          />
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default TooltipTypeSelector;
