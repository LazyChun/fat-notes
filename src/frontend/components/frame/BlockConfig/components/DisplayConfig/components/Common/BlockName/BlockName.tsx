import React from "react";
import { Checkbox, Space } from "antd";
import { useBoardVariableMentions, useI18n, useValidForm } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import styles from "./BlockName.less";
import { DisplayBox, DisplayHighLight } from "../";
import { EasyVarInput, FatForm } from "components";
interface BlockNameProps {
  required?: boolean;
}

// 组件名称
const BlockName = ({ required = false }: BlockNameProps) => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const mentionVars = useBoardVariableMentions(currentBlock?.boardId);
  const { vErrors, onAsyncValid } = useValidForm({
    valids: required
      ? [
          {
            validKey: "title",
            rules: [
              {
                required: true,
                message: i18n.text("block.name.empty.error"),
              },
            ],
          },
        ]
      : undefined,
  });
  // 输入标题
  const handleChangeTitle = (title: string) => {
    dispatch(onUpdateEditBlock({ path: "title", value: title }));
    if (required) {
      onAsyncValid(["title"]);
    }
  };

  // 更新展示状态
  const handleShowName = (show: boolean) => {
    dispatch(onUpdateEditBlock({ path: "showTitle", value: show }));
  };

  return (
    <DisplayBox className={styles.container}>
      <FatForm.Item
        colon={false}
        label={<DisplayHighLight>{i18n.text("common.title")}</DisplayHighLight>}
        validateFirst
        required={required}
        errors={required ? vErrors("title") : undefined}
      >
        <Space>
          <DisplayHighLight
            text={
              currentBlock.title ||
              currentBlock?.defaultTitle ||
              i18n.text("common.title.placeholder")
            }
          >
            <div className={styles.nameInput}>
              <EasyVarInput
                size="middle"
                placeholder={
                  currentBlock?.defaultTitle ||
                  i18n.text("common.title.placeholder")
                }
                value={currentBlock?.title}
                vars={mentionVars}
                onChange={(e) => handleChangeTitle(e.target.value)}
              />
            </div>
          </DisplayHighLight>
          <Checkbox
            onChange={(e) => handleShowName(e.target.checked)}
            checked={!!currentBlock.showTitle}
          >
            <DisplayHighLight>{i18n.text("common.show")}</DisplayHighLight>
          </Checkbox>
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default BlockName;
