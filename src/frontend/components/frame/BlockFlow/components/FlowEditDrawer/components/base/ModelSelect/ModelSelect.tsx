import React, { useEffect, useMemo, useRef } from "react";
import { Select } from "antd";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchAiConf } from "reducers/settings/aiSlice";

interface ModelSelectProps {
  value?: string;
  onChange: (value: string) => void;
}

const ModelSelect = (props: ModelSelectProps) => {
  const { value, onChange } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { models, loading } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);

  const options = useMemo(() => {
    return models.map((m) => ({
      label: m.name || m.id,
      value: m.id,
    }));
  }, [models]);

  useEffect(() => {
    if (models.length > 0) return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [dispatch, loading, models.length]);

  const defaultModelId = useMemo(() => {
    const defaultModel = models.find((m) => m.isDefault) || models[0];
    return defaultModel?.id || "";
  }, [models]);

  useEffect(() => {
    if (!defaultModelId) return;

    const currentValue = value || "";
    const exists =
      currentValue !== "" && models.some((m) => m.id === currentValue);

    if ((!currentValue || !exists) && defaultModelId !== currentValue) {
      onChange(defaultModelId);
    }
  }, [defaultModelId, models, onChange, value]);

  return (
    <FatForm.Item
      style={{ marginBottom: 8 }}
      label={i18n.text("block.flow.node.config.llm.model")}
    >
      <Select
        size="small"
        value={value || undefined}
        onChange={onChange}
        options={options}
        placeholder={i18n.text("block.flow.node.config.llm.model.placeholder")}
      />
    </FatForm.Item>
  );
};

export default ModelSelect;

