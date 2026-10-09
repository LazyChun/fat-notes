import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button, Space, Spin, message } from "antd";
import { cloneDeep, isEqual, omit, set } from "lodash";
import { useI18n } from "hooks";
import { componentStyle } from "utils";
import type { ComponentStyle } from "@/utils/componentStyle";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchComponentStyle,
  saveComponentStyle,
} from "reducers/settings/settingsSlice";
import {
  EditTarget,
  PanelDisplay,
  TooltipDisplay,
} from "@/components/frame/BlockConfig/components/DisplayConfig/components/Common";
import styles from "./ComponentStyleSettings.less";

// 编辑器按卡片的 commonOptions 读写，浮层挂在 commonOptions.tooltip 下
const toDraft = (style: ComponentStyle): Block.CommonOptions => {
  const editable = componentStyle.getEditableStyle(style);
  return cloneDeep({
    ...editable.panel,
    tooltip: editable.tooltip as Block.ChartTooltip,
  });
};

const fromDraft = (draft: Block.CommonOptions): ComponentStyle =>
  componentStyle.toSavedStyle({
    panel: omit(draft, "tooltip"),
    tooltip: draft.tooltip || {},
  });

const getErrorText = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const ComponentStyleSettings: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const saved = useAppSelector((state) => state.settings.componentStyle);
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const [draft, setDraft] = useState<Block.CommonOptions | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    dispatch(fetchComponentStyle())
      .unwrap()
      .then((style) => {
        if (!cancelled) {
          setDraft(toDraft(style));
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        message.error(getErrorText(error, i18n.text("common.error.unknown")));
        setDraft(toDraft(savedRef.current));
      });
    return () => {
      cancelled = true;
    };
  }, [dispatch, i18n]);

  const target = useMemo(
    () => (draft ? { commonOptions: draft } : undefined),
    [draft],
  );

  const dirty = useMemo(
    () => !!draft && !isEqual(fromDraft(draft), saved),
    [draft, saved],
  );

  const isBuiltin = useMemo(
    () => !!draft && isEqual(fromDraft(draft), {}),
    [draft],
  );

  const handleUpdate = (path: string, value: unknown) => {
    setDraft((prev) => {
      if (!prev) {
        return prev;
      }
      const next = { commonOptions: cloneDeep(prev) };
      set(next, path, value);
      return next.commonOptions;
    });
  };

  const handleReset = () => {
    setDraft(toDraft({}));
  };

  const handleSave = async () => {
    if (!draft) {
      return;
    }
    setSaving(true);
    try {
      const style = await dispatch(
        saveComponentStyle(fromDraft(draft)),
      ).unwrap();
      setDraft(toDraft(style));
      message.success(i18n.text("common.save.success"));
    } catch (error: unknown) {
      message.error(getErrorText(error, i18n.text("common.error.unknown")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Spin spinning={draft === null}>
      <div className={styles.container}>
        <div className={styles.title}>
          {i18n.text("settings.basic.componentStyle.title")}
        </div>
        <div className={styles.desc}>
          {i18n.text("settings.basic.componentStyle.desc")}
        </div>
        {target ? (
          <div className={styles.editor}>
            <EditTarget block={target} onUpdate={handleUpdate}>
              <PanelDisplay hideTitleHighLight defaultExpand />
              <TooltipDisplay defaultExpand />
            </EditTarget>
          </div>
        ) : null}
        <Space>
          <Button
            type="primary"
            loading={saving}
            disabled={!dirty}
            onClick={handleSave}
          >
            {i18n.text("common.save")}
          </Button>
          <Button disabled={isBuiltin} onClick={handleReset}>
            {i18n.text("settings.basic.componentStyle.reset")}
          </Button>
        </Space>
      </div>
    </Spin>
  );
};

export default ComponentStyleSettings;
