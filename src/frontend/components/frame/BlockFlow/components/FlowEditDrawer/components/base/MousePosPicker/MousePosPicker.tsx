import React, { useMemo, useState } from "react";
import { Button } from "antd";
import { useI18n } from "hooks";

interface MousePosPickerProps {
  onPick: (pos: { x: number; y: number }) => void;
}

const MousePosPicker: React.FC<MousePosPickerProps> = ({ onPick }) => {
  const i18n = useI18n();
  const [picking, setPicking] = useState(false);

  const btnStyle = useMemo<React.CSSProperties>(
    () => ({
      color: "#52c41a",
      borderColor: "#52c41a",
    }),
    [],
  );

  const handlePickPos = async () => {
    if (picking) {
      return;
    }
    setPicking(true);
    try {
      const resp = await $.get<{ x: number; y: number }>(
        "/pickScreenPos/master?timeout=60",
      );
      if (resp?.isOk && resp?.data) {
        onPick(resp.data);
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
      onClick={handlePickPos}
    >
      {i18n.text("block.flow.node.config.scMouseClick.pickPos")}
    </Button>
  );
};

export default MousePosPicker;
