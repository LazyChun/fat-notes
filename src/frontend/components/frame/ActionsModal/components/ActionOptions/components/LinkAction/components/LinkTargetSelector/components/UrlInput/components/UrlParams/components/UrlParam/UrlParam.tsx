import React from "react";
import { ParamItem as UrlParamItem } from "@/utils/urlPath";
import styles from "./UrlParam.less";
import { Input } from "antd";
import { SelectInput, Icon } from "components";
import { IconType } from "enums";

interface UrlParamProps {
  item: UrlParamItem;
  onUpdateUrl: (key: string, value: string, index: number) => void;
  onAddParam: (index: number) => void;
  onDelete: (index: number) => void;
  paramsOptions: Action.ParamsItem[];
}

const UrlParam = (props: UrlParamProps) => {
  const { item, onUpdateUrl, onAddParam, onDelete, paramsOptions } = props;
  const handleUpdateUrl = (key: string, value: string) => {
    onUpdateUrl(key, value, item.index);
  };
  return (
    <div className={styles.container}>
      <Input
        value={item.key}
        onChange={(e) => handleUpdateUrl("key", e.target.value)}
        placeholder={"key"}
        className={styles.input}
      />
      <SelectInput
        value={item.value}
        className={styles.valueInput}
        onUpdateValue={(value) => handleUpdateUrl("value", value)}
        placeholder={"value"}
        options={paramsOptions}
      />
      <Icon
        size={16}
        button
        type={IconType.ADD}
        onClick={() => onAddParam(item.index + 1)}
      />
      <Icon
        size={16}
        onClick={() => onDelete(item.index)}
        button
        type={IconType.TRASH}
      />
    </div>
  );
};

export default UrlParam;
