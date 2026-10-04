import React, { useRef } from "react";
import { Button, ColorPicker, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { color } from "utils";
import ColorSwatch from "../ColorSwatch/ColorSwatch";
import styles from "./ColorSlotEditor.less";

interface ColorSlotEditorProps {
  title: string;
  colors: string[];
  onChange: (colors: string[]) => void;
  onReset: () => void;
}

const ColorSlotEditor: React.FC<ColorSlotEditorProps> = (props) => {
  const { title, colors, onChange, onReset } = props;
  const i18n = useI18n();
  const max = color.MAX_RECOMMEND_COLORS;
  const addSessionRef = useRef<string[] | null>(null);

  const updateColor = (index: number, value: string) => {
    const next = color.normalizeRecommendColor(value);
    if (!next) {
      message.warning(i18n.text("settings.basic.colors.invalid"));
      return;
    }
    if (colors.some((item, itemIndex) => item === next && itemIndex !== index)) {
      message.warning(i18n.text("settings.basic.colors.duplicate"));
      return;
    }
    onChange(colors.map((item, itemIndex) => (itemIndex === index ? next : item)));
  };

  const addColor = (value: string) => {
    const next = color.normalizeRecommendColor(value);
    if (!next) {
      message.warning(i18n.text("settings.basic.colors.invalid"));
      return;
    }
    const base = addSessionRef.current ?? colors;
    if (base.includes(next)) {
      message.warning(i18n.text("settings.basic.colors.duplicate"));
      return;
    }
    if (addSessionRef.current === null && base.length >= max) {
      message.warning(i18n.text("settings.basic.colors.limit", { max }));
      return;
    }
    if (addSessionRef.current === null) {
      addSessionRef.current = base;
    }
    onChange([...base, next]);
  };

  const removeColor = (index: number) => {
    onChange(colors.filter((_, itemIndex) => itemIndex !== index));
  };

  return (
    <div className={styles.slot}>
      <div className={styles.slotTitle}>{title}</div>
      <div className={styles.grid}>
        {colors.map((item, index) => (
          <ColorSwatch
            key={`${item}-${index}`}
            value={item}
            removeText={i18n.text("settings.basic.colors.remove")}
            onChange={(value: string) => updateColor(index, value)}
            onRemove={() => removeColor(index)}
          />
        ))}
        <ColorPicker
          disabled={colors.length >= max}
          onOpenChange={(open) => {
            if (open) {
              addSessionRef.current = null;
            }
          }}
          onChangeComplete={(next) => addColor(next.toHexString())}
        >
          <button
            type="button"
            className={styles.add}
            disabled={colors.length >= max}
            title={i18n.text("settings.basic.colors.add")}
          >
            <PlusOutlined />
          </button>
        </ColorPicker>
      </div>
      <div className={styles.slotBar}>
        <span className={styles.count}>
          {i18n.text("settings.basic.colors.count", {
            count: colors.length,
            max,
          })}
        </span>
        <Button type="link" size="small" onClick={onReset}>
          {i18n.text("settings.basic.colors.reset")}
        </Button>
      </div>
    </div>
  );
};

export default ColorSlotEditor;
