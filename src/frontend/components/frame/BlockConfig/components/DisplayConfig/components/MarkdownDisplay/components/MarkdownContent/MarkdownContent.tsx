import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./MarkdownContent.less";
import { EasyVarInput } from "components";
import { useBlockInputBindings, useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const MarkdownContent = () => {
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const dispatch = useAppDispatch();
  const mdProperty = currentBlock?.options?.markdown;
  const { inputVars } = useBlockInputBindings({
    bConfig:
      currentBlock ||
      ({
        id: "",
        boardId: "",
        options: {},
      } as unknown as Block.Item),
  });
  const mentionVars = useMemo(() => {
    return inputVars.map((item) => ({
      id: item.id,
      name: item.name,
      dataType: "string",
      system: item.system,
    }));
  }, [inputVars]);

  return (
    <div className={classNames(styles.container)}>
      <EasyVarInput.TextArea
        value={mdProperty?.content}
        autoSize={{ minRows: 6, maxRows: 16 }}
        vars={mentionVars}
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
