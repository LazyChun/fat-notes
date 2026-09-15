import React, { useMemo, useState } from "react";
import { Button } from "antd";
import { useI18n } from "hooks";

interface MouseColorPickerProps {
  onPick: (color: string) => void;
  windowUid?: string;
  timeout?: number;
  textKey?: string;
}

const MouseColorPicker: React.FC<MouseColorPickerProps> = ({
  onPick,
  windowUid = "master",
  timeout = 60,
  textKey = "block.flow.node.config.scFindColor.pickColor",
}) => {
  const i18n = useI18n();
  const [picking, setPicking] = useState(false);

  const btnStyle = useMemo<React.CSSProperties>(
    () => ({
      color: "#52c41a",
      borderColor: "#52c41a",
    }),
    [],
  );

  const handlePickColor = async () => {
    if (picking) {
      return;
    }
    setPicking(true);
    try {
      const resp = await $.get<{ color: string }>(
        `/pickScreenColor/${windowUid}?timeout=${timeout}`,
      );
      if (resp?.isOk && resp?.data?.color) {
        onPick(resp.data.color);
      }
    } finally {
      setPicking(false);
    }
  };

  return (
    <Button
      size="small"
      style={btnStyle}
      loading={picking}
      disabled={picking}
      onClick={handlePickColor}
    >
      {i18n.text(textKey)}
    </Button>
  );
};

export default MouseColorPicker;
