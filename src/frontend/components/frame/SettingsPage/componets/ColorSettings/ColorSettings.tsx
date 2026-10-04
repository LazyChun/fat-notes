import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button, Spin, message } from "antd";
import { useI18n } from "hooks";
import { color } from "utils";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchRecommendColors,
  saveRecommendColors,
} from "reducers/settings/settingsSlice";
import { ColorSlotEditor } from "./components";
import styles from "./ColorSettings.less";

const sameMap = (
  left: Record<string, string[]>,
  right: Record<string, string[]>,
) =>
  color.RECOMMEND_COLOR_SLOTS.every(
    (slot) => (left[slot] || []).join("|") === (right[slot] || []).join("|"),
  );

const ColorSettings: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const saved = useAppSelector((state) => state.settings.recommendColors);
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const [draft, setDraft] = useState<Record<string, string[]> | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    dispatch(fetchRecommendColors())
      .unwrap()
      .then((colors) => {
        if (!cancelled) {
          setDraft(color.mergeRecommendColors(colors));
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        const text =
          error instanceof Error
            ? error.message
            : i18n.text("common.error.unknown");
        message.error(text);
        setDraft(color.mergeRecommendColors(savedRef.current));
      });
    return () => {
      cancelled = true;
    };
  }, [dispatch, i18n]);

  const savedView = useMemo(
    () => color.mergeRecommendColors(saved),
    [saved],
  );

  const dirty = useMemo(() => {
    if (!draft) {
      return false;
    }
    return !sameMap(draft, savedView);
  }, [draft, savedView]);

  const updateSlot = (slot: string, colors: string[]) => {
    setDraft((prev) => {
      if (!prev) {
        return prev;
      }
      return { ...prev, [slot]: colors };
    });
  };

  const onSave = async () => {
    if (!draft) {
      return;
    }
    setSaving(true);
    try {
      const colors = await dispatch(saveRecommendColors(draft)).unwrap();
      setDraft(color.mergeRecommendColors(colors));
      message.success(i18n.text("common.save.success"));
    } catch (error: unknown) {
      const text =
        error instanceof Error
          ? error.message
          : i18n.text("common.error.unknown");
      message.error(text);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Spin spinning={draft === null}>
      <div className={styles.container}>
        <div className={styles.title}>
          {i18n.text("settings.basic.colors.title")}
        </div>
        <div className={styles.desc}>
          {i18n.text("settings.basic.colors.desc", {
            max: color.MAX_RECOMMEND_COLORS,
          })}
        </div>
        {color.RECOMMEND_COLOR_SLOTS.map((slot) => (
          <ColorSlotEditor
            key={slot}
            title={i18n.text(`settings.basic.colors.${slot}`)}
            colors={draft?.[slot] || []}
            onChange={(next) => updateSlot(slot, next)}
            onReset={() => updateSlot(slot, color.getSlotDefaultColors(slot))}
          />
        ))}
        <Button
          type="primary"
          loading={saving}
          disabled={!dirty}
          onClick={onSave}
        >
          {i18n.text("common.save")}
        </Button>
      </div>
    </Spin>
  );
};

export default ColorSettings;
