import React, { useMemo, useState } from "react";
import styles from "./OutputAudioFormatSelect.less";
import { useFfmpegOutputFormats, useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";
import { Select } from "antd";

const OutputAudioFormatSelect = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.AudioTranscodeNode>();
  const { formats, loading } = useFfmpegOutputFormats(
    "/app/flow/ffmpegAudioFormats",
  );
  const [search, setSearch] = useState<string>("");

  const options = useMemo(() => {
    const base = ["mp3", "aac", "flac", "wav", "ogg", "opus", "m4a", "alac"];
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
      label={i18n.text("block.flow.node.audioTranscode.outputAudioFormat")}
    >
      <Select
        className={styles.select}
        size="small"
        showSearch
        allowClear
        loading={loading}
        value={(node.outputAudioFormat || "mp3").trim() || "mp3"}
        options={options}
        onSearch={(v) => setSearch(String(v || ""))}
        onChange={(v) => {
          const next = String(v || "").trim();
          onUpdateNode({
            id: node.id,
            outputAudioFormat: next || "mp3",
          });
        }}
      />
    </FatForm.Item>
  );
};

export default OutputAudioFormatSelect;
