import React from "react";
import styles from "./QueryTextItem.less";
import { EasyVarInput, Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { When } from "react-if";

interface QueryTextItemProps {
  item: LogicFlow.MemoryQueryText;
  vars: LogicFlow.VarItem[];
  canDelete: boolean;
  onDelete: (id: string) => void;
  onUpdate: (item: LogicFlow.MemoryQueryText) => void;
}

const QueryTextItem = (props: QueryTextItemProps) => {
  const { item, vars, onDelete, onUpdate, canDelete } = props;
  const i18n = useI18n();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({
      ...item,
      value: e.target.value,
    });
  };

  const handleDelete = () => {
    onDelete(item.id);
  };

  return (
    <div className={styles.container}>
      <EasyVarInput
        vars={vars}
        placeholder={i18n.text(
          "block.flow.node.config.memoryRead.queryText.placeholder",
        )}
        size="small"
        value={item.value}
        onChange={handleChange}
      />
      <When condition={canDelete}>
        <Icon type={IconType.REMOVE} button size={16} onClick={handleDelete} />
      </When>
    </div>
  );
};

export default QueryTextItem;
