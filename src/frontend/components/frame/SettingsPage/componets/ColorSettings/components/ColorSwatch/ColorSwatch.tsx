import React from "react";
import { ColorPicker } from "antd";
import { CloseOutlined } from "@ant-design/icons";
import classNames from "classnames";
import { color } from "utils";
import styles from "./ColorSwatch.less";

interface ColorSwatchProps {
  value: string;
  removeText: string;
  onChange: (value: string) => void;
  onRemove: () => void;
}

const ColorSwatch: React.FC<ColorSwatchProps> = (props) => {
  const { value, removeText, onChange, onRemove } = props;
  const transparent = color.isTransparent(value);

  return (
    <div className={styles.item}>
      <ColorPicker
        value={value}
        onChangeComplete={(next) => onChange(next.toHexString())}
      >
        <button
          type="button"
          className={classNames(styles.swatch, {
            [styles.transparent]: transparent,
          })}
          style={transparent ? undefined : { backgroundColor: value }}
          title={value}
        />
      </ColorPicker>
      <button
        type="button"
        className={styles.remove}
        title={removeText}
        onClick={onRemove}
      >
        <CloseOutlined />
      </button>
    </div>
  );
};

export default ColorSwatch;
