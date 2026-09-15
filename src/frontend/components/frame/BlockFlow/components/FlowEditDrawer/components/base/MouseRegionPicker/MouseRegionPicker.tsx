import React, { useMemo, useState } from "react";
import { Button } from "antd";
import { useI18n } from "hooks";

export interface MouseRegion {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface MouseRegionPickerProps {
  onPick: (region: MouseRegion) => void;
  windowUid?: string;
  timeout?: number;
  textKey?: string;
}

const MouseRegionPicker: React.FC<MouseRegionPickerProps> = ({
  onPick,
  windowUid = "master",
  timeout = 60,
  textKey = "block.flow.node.config.scFindImg.region.pick",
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

  const handlePickRegion = async () => {
    if (picking) {
      return;
    }
    setPicking(true);
    try {
      const resp = await $.get<MouseRegion>(
        `/pickScreenRegion/${windowUid}?timeout=${timeout}`,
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
      onClick={handlePickRegion}
    >
      {i18n.text(textKey)}
    </Button>
  );
};

export default MouseRegionPicker;
