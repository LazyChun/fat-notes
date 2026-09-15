import React, { useCallback, useMemo } from "react";
import classNames from "classnames";
import styles from "./TextContent.less";
import { EasyVarInput } from "components";
import { useI18n, useBlockInputBindings } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

interface TextContentProps {}

// 文本内容
const TextContent = (props: TextContentProps) => {
  // 国际化
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const dispatch = useAppDispatch();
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
    return inputVars.map((v) => ({
      id: v.id,
      name: v.name,
      dataType: "string",
    }));
  }, [inputVars]);

  // 更新文本内容
  const handleChangeValue = useCallback(
    (value: string) => {
      dispatch(onUpdateEditBlock({ path: "options.text.content", value }));
    },
    [dispatch],
  );

  console.log("mVars==========>>>", mentionVars);

  return (
    <div className={classNames(styles.container)}>
      <EasyVarInput.TextArea
        placeholder={i18n.text(
          "block.text.config.display.content.placeholder",
        )}
        value={currentBlock?.options?.text?.content}
        onChange={(e) => handleChangeValue(e.target.value)}
        vars={mentionVars}
        autoSize={{ minRows: 6, maxRows: 6 }}
        maxLength={2000}
      />
    </div>
  );
};

export default TextContent;
