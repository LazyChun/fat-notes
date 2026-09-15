import React, { useMemo, useState } from "react";
import { Button } from "antd";
import { useI18n } from "hooks";

interface MouseTextPickerProps {
  onPick: (text: string) => void;
  windowUid?: string;
  timeout?: number;
  ocrType?: string;
  textKey?: string;
}

const MouseTextPicker: React.FC<MouseTextPickerProps> = ({
  onPick,
  windowUid = "master",
  timeout = 60,
  ocrType = "system",
  textKey = "block.flow.node.config.scFindText.pickText",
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

  const handlePickText = async () => {
    if (picking) return;

    setPicking(true);
    try {
      const regionResp = await $.get<LogicFlow.ScRegion>(
        `/pickScreenRegion/${windowUid}?timeout=${timeout}`,
      );
      if (!regionResp?.isOk || !regionResp?.data) {
        return;
      }

      const ocrResp = await $.post<{
        engineUsed: string;
        result: { text: string };
      }>("app/ocr/recognizeRegion", {
        region: regionResp.data,
        ocrType,
      });

      const text = (ocrResp.data?.result?.text || "").trim();
      if (text) {
        onPick(text);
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
      onClick={handlePickText}
    >
      {i18n.text(textKey)}
    </Button>
  );
};

export default MouseTextPicker;
