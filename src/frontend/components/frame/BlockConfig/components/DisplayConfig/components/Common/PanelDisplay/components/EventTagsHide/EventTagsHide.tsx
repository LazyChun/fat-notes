import React from "react";
import { Select } from "antd";
import { useI18n } from "hooks";
import {
  DisplayBox,
  DisplayHighLight,
  useEditTargetUpdate,
  useEditTargetValue,
} from "../../../../Common";
import { FatForm } from "components";

const hideTypes: Block.HideEventTagType[] = ["trigger", "receive"];

// 事件标签：隐藏卡片上的触发事件/接收事件标签
const EventTagsHide = () => {
  const i18n = useI18n();
  const update = useEditTargetUpdate();
  const hideEventTags = useEditTargetValue(
    (block) => block?.commonOptions?.hideEventTags,
  );
  const handleChange = (values: Block.HideEventTagType[]) => {
    update("commonOptions.hideEventTags", values);
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("common.config.display.panel.title.eventTags")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Select<Block.HideEventTagType[]>
          mode="multiple"
          allowClear={true}
          style={{ width: "100%" }}
          value={hideEventTags || []}
          onChange={handleChange}
          placeholder={i18n.text(
            "common.config.display.panel.title.eventTags.placeholder",
          )}
          options={hideTypes.map((type) => ({
            value: type,
            label: i18n.text(
              "common.config.display.panel.title.eventTags." + type,
            ),
          }))}
        />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default EventTagsHide;
