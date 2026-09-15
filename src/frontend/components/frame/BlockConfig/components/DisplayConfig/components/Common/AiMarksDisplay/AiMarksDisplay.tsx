import React from "react";
import { Input } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { FatForm, TagsSelector } from "components";
import { DisplayBox, DisplayCollapse, DisplayHighLight } from "../";

const AiMarksDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const aiMarks = useAppSelector((s) => s.blockEdit.currentBlock?.aiMarks);

  return (
    <DisplayCollapse
      title={i18n.text("block.aiMarks.title")}
      defaultExpand={false}
    >
      <FatForm style={{ marginTop: 16 }}>
        <DisplayBox>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>
                {i18n.text("block.aiMarks.tags")}
              </DisplayHighLight>
            }
          >
            <TagsSelector
              value={aiMarks?.tags || []}
              placeholderTextId={"block.aiMarks.tags.placeholder"}
              onChange={(tagIds) =>
                dispatch(
                  onUpdateEditBlock({ path: "aiMarks.tags", value: tagIds }),
                )
              }
            />
          </FatForm.Item>
        </DisplayBox>

        <DisplayBox>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>
                {i18n.text("block.aiMarks.description")}
              </DisplayHighLight>
            }
          >
            <Input.TextArea
              value={aiMarks?.description}
              autoSize={{ minRows: 2, maxRows: 6 }}
              placeholder={i18n.text("block.aiMarks.description.placeholder")}
              onChange={(e) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "aiMarks.description",
                    value: e.target.value,
                  }),
                )
              }
            />
          </FatForm.Item>
        </DisplayBox>
      </FatForm>
    </DisplayCollapse>
  );
};

export default AiMarksDisplay;
