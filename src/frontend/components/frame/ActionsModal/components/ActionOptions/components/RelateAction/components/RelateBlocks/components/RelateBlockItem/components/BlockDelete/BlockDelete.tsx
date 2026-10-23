import React from "react";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onEditLines,
  onEditLinkLines,
} from "reducers/block/blockActionSlice";
import { useI18n } from "hooks";

interface BlockDeleteProps {
  onUpdateRelate: (
    key: keyof Block.RelatePayload,
    value: string | string[]
  ) => void;
  action: Block.Action;
  lineOption: Action.LinkLineOption;
}

const BlockDelete = (props: BlockDeleteProps) => {
  const { onUpdateRelate, action, lineOption } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock
  );
  const handleDelete = () => {
    const linkLines = currentBlock.linkLines || [];
    const lines = currentBlock.lines || [];
    const actions = currentBlock.actions || [];
    const otherActions = actions.filter((item) => item.id !== action.id);
    const deletedLines = lines.filter(
      (item) =>
        item.actionId === action.id && item.linkLineId === lineOption.linkLineId,
    );
    const newLines = lines.filter(
      (item) => !deletedLines.map((i) => i.id).includes(item.id)
    );
    dispatch(onEditLines({ lines: newLines }));
    // 如果linkLines未被其他action引用，则删除
    if (
      !otherActions.find(
        (item) =>
          (item.actionId === "relate" || item.actionId === "filter") &&
          item.relate?.linkLineIds?.includes(lineOption.linkLineId)
      )
    ) {
      const newLinkLines = linkLines.filter(
        (item) => item.id !== lineOption.linkLineId
      );
      dispatch(onEditLinkLines({ linkLines: newLinkLines }));
    }
    const actionLinkLines = action.relate?.linkLineIds || [];
    onUpdateRelate(
      "linkLineIds",
      actionLinkLines.filter((item) => item !== lineOption.linkLineId)
    );
  };
  return (
    <Tip text={i18n.text("action.relate.linkLine.delete.hint")}>
      <Icon
        button={true}
        onClick={() => handleDelete()}
        type={IconType.TRASH}
        size={16}
      />
    </Tip>
  );
};

export default BlockDelete;
