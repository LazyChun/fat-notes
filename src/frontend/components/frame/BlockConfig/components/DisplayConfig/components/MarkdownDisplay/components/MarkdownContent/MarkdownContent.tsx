import React from "react";
import classNames from "classnames";
import styles from "./MarkdownContent.less";
import { Input } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const MarkdownContent = () => {
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const dispatch = useAppDispatch();
  const mdProperty = currentBlock?.options?.markdown;

  return (
    <div className={classNames(styles.container)}>
      <Input.TextArea
        value={mdProperty?.content}
        autoSize={{ minRows: 6, maxRows: 16 }}
        onChange={(e) =>
          dispatch(
            onUpdateEditBlock({
              path: "options.markdown.content",
              value: e.target.value,
            }),
          )
        }
        placeholder={i18n.text(
          "block.markdown.config.display.content.placeholder",
        )}
      />
    </div>
  );
};

export default MarkdownContent;
