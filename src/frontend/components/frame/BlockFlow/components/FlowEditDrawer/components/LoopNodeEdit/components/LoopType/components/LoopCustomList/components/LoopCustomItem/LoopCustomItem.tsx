import React from "react";
import styles from "./LoopCustomItem.less";
import { EasyVarInput, Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";

interface LoopCustomItemProps {
  loopItem: LogicFlow.LoopItem;
  vars: LogicFlow.VarItem[];
  onDelete: (id: string) => void;
  onUpdate: (item: LogicFlow.LoopItem) => void;
}

const LoopCustomItem = (props: LoopCustomItemProps) => {
  const { loopItem, vars, onDelete, onUpdate } = props;
  const i18n = useI18n();

  // 更新循环项的值
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({
      ...loopItem,
      value: e.target.value,
    });
  };

  // 删除循环项
  const handleDelete = () => {
    onDelete(loopItem.id);
  };

  return (
    <div className={styles.container}>
      <EasyVarInput
        vars={vars}
        placeholder={i18n.text(
          "block.flow.node.loop.loopType.basic.placeholder"
        )}
        size="small"
        value={loopItem.value}
        onChange={handleChange}
      />
      <Icon type={IconType.REMOVE} button size={16} onClick={handleDelete} />
    </div>
  );
};

export default LoopCustomItem;
