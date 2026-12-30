import React, { useMemo, useState } from "react";
import styles from "./OutputVideoFormatSelect.less";
import { useFfmpegOutputFormats, useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";
import { Select } from "antd";

const OutputVideoFormatSelect = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.VideoTranscodeNode>();
  const { formats, loading } = useFfmpegOutputFormats(
    "/app/flow/ffmpegVideoFormats",
  );
  const [search, setSearch] = useState<string>("");

  const options = useMemo(() => {
    const base = ["mp4", "mkv", "mov", "webm", "avi"];
    const all = formats.length > 0 ? formats : base;
    const normalized = all
      .map((f) => String(f).trim().toLowerCase())
      .filter((f) => !!f);
    const unique = Array.from(new Set(normalized));
    const s = search.trim().toLowerCase();
    if (s && !unique.includes(s)) unique.unshift(s);
    return unique.map((f) => ({ label: f.toUpperCase(), value: f }));
  }, [formats, search]);

  return (
    <FatForm.Item
      label={i18n.text("block.flow.node.videoTranscode.outputVideoFormat")}
    >
      <Select
        className={styles.select}
        size="small"
        showSearch
        allowClear
        loading={loading}
        value={(node.outputVideoFormat || "mp4").trim() || "mp4"}
        options={options}
        onSearch={(v) => setSearch(String(v || ""))}
        onChange={(v) => {
          const next = String(v || "").trim();
          onUpdateNode({
            id: node.id,
            outputVideoFormat: next || "mp4",
          });
        }}
      />
    </FatForm.Item>
  );
};

export default OutputVideoFormatSelect;
