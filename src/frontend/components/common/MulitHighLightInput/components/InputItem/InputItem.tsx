import React from "react";
import styles from "./InputItem.less";
import classNames from "classnames";
import { Input } from "antd";
import { ColorSelector } from "components";
import { LinkInput } from "../";
import { PlusCircleOutlined, MinusCircleOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
interface InputItemProps {
  item: UI.HighLightText;
  searchText?: string;
  searchColor?: string;
  searchClass?: string;
  itemLength: number;
  isLastOne: boolean;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onUpdate: (item: UI.HighLightText) => void;
}

const InputItem = (props: InputItemProps) => {
  const {
    item,
    searchClass,
    searchColor,
    searchText,
    onAdd,
    onRemove,
    onUpdate,
    itemLength,
    isLastOne,
  } = props;
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <Input
        value={item.text}
        placeholder={i18n.text("common.mulitHighLightInput.text.placeholder")}
        onChange={(e) => onUpdate({ ...item, text: e.target.value })}
      />
      <ColorSelector
        type={"text"}
        value={item.color}
        onSelect={(color) => onUpdate({ ...item, color })}
      />
      <LinkInput
        item={item}
        onUpdate={onUpdate}
        searchColor={searchColor}
        searchText={searchText}
        searchClass={searchClass}
      />
      <div className={styles.iconsWrap}>
        {itemLength > 1 ? (
          <div onClick={() => onRemove(item.id)} className={styles.icon}>
            <MinusCircleOutlined />
          </div>
        ) : null}
        {isLastOne ? (
          <div onClick={() => onAdd()} className={styles.icon}>
            <PlusCircleOutlined />
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default InputItem;
