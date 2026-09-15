import React, { useEffect, useMemo, useRef } from "react";
import { Select } from "antd";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchAiConf } from "reducers/settings/aiSlice";

interface OcrSelectProps {
  value?: string;
  onChange: (value?: string) => void;
}

const OcrSelect = (props: OcrSelectProps) => {
  const { value, onChange } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { ocrs, loading } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);

  useEffect(() => {
    if (ocrs.length > 0) return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [dispatch, loading, ocrs.length]);

  const options = useMemo(() => {
    return ocrs.map((o) => ({
      label: o.name || o.id,
      value: o.id,
      disabled: o.enabled === false,
    }));
  }, [ocrs]);

  const placeholder = useMemo(() => {
    const defaultOcr = ocrs.find((o) => o.isDefault) || ocrs[0];
    if (!defaultOcr) return i18n.text("common.select.placeohoder");
    return i18n.text("block.flow.node.config.documentExtractor.ocrId.placeholder", {
      defaultName: defaultOcr.name || defaultOcr.id,
    });
  }, [i18n, ocrs]);

  return (
    <FatForm.Item
      style={{ marginBottom: 8 }}
      label={i18n.text("block.flow.node.config.documentExtractor.ocrId")}
    >
      <Select
        size="small"
        value={value || undefined}
        onChange={(v) => onChange(v)}
        allowClear={true}
        options={options}
        placeholder={placeholder}
      />
    </FatForm.Item>
  );
};

export default OcrSelect;
