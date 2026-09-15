import React from "react";
import { Button } from "antd";
import { SelectInput } from "components";
import styles from "./LinkInput.less";
import { useI18n } from "hooks";
import { PlusOutlined } from "@ant-design/icons";

interface LinkInputProps {
  linkUrl: string;
  onUpdateUrl: (value: string) => void;
  onSave: () => void;
  onAddParam: () => void;
  paramsOptions: Action.ParamsItem[];
}

const LinkInput = (props: LinkInputProps) => {
  const { linkUrl, onUpdateUrl, onSave, onAddParam, paramsOptions } = props;
  const i18n = useI18n();

  return (
    <div className={styles.container}>
      <SelectInput
        value={linkUrl}
        className={styles.input}
        placeholder={i18n.text("action.url.placeholder")}
        onBlur={() => onSave()}
        options={paramsOptions}
        onUpdateValue={(url) => onUpdateUrl(url)}
      />
      <Button
        icon={<PlusOutlined />}
        color={"primary"}
        variant={"dashed"}
        onClick={() => onAddParam()}
      >
        {i18n.text("action.link.params.add")}
      </Button>
    </div>
  );
};

export default LinkInput;
