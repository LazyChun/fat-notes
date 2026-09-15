import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "./OutputVideoFormatSelect.less";
import { useFlowNode, useI18n } from "hooks";
import { FatForm } from "components";
import { Select } from "antd";
import requests from "@/utils/requests";

const OutputVideoFormatSelect = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.VideoTranscodeNode>();

  const fetchedRef = useRef(false);
  const [formats, setFormats] = useState<string[]>([]);
  const [search, setSearch] = useState<string>("");

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    (async () => {
      const resp = await requests.get<string[]>("/app/flow/ffmpegVideoFormats");
      if (resp?.isOk && Array.isArray(resp.data)) {
        setFormats(resp.data.filter((x) => typeof x === "string" && x.trim()));
      }
    })().catch(() => {});
  }, []);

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

