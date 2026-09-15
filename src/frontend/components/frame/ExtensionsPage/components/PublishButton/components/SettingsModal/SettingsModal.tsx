import React from "react";
import styles from "./SettingsModal.less";
import { Input, Modal, message } from "antd";
import { FatForm, TagsSelector } from "components";
import { useI18n } from "hooks";
import { useEffect, useMemo, useState } from "react";
import { useAppSelector } from "reducers/store";
import { requests } from "utils";

interface SettingsModalValues {
  customTags?: string[];
  description?: string;
  short_desc?: string;
}

interface CustomTagItem {
  id: string;
  name?: string;
  color?: string;
}

interface SettingsModalProps {
  open: boolean;
  extensionId?: string;
  extensionName?: string;
  values: SettingsModalValues;
  onCancel: () => void;
  onOk?: (values: SettingsModalValues) => void;
  onAutoBumpVersion?: () => void;
  onSaved?: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = (props) => {
  const { open, extensionId, extensionName, values, onCancel, onOk, onSaved } =
    props;
  const i18n = useI18n();
  const [form] = FatForm.useForm<SettingsModalValues>();
  const [submitting, setSubmitting] = useState(false);
  const systemTags = useAppSelector((state) => state.systemData.tags);

  const systemTagMap = useMemo(() => {
    const map = new Map<string, { name?: string; color?: string }>();
    (systemTags || []).forEach((tag) => {
      map.set(String(tag.id), {
        name: tag.name,
        color: tag.color || undefined,
      });
    });
    return map;
  }, [systemTags]);

  const normalizeCustomTagsToIds = (raw: unknown): string[] => {
    if (!raw) return [];
    if (Array.isArray(raw)) {
      return raw
        .map((item) => {
          if (typeof item === "string") return item;
          if (item && typeof item === "object" && "id" in item) {
            return String((item as CustomTagItem).id || "");
          }
          return "";
        })
        .filter(Boolean);
    }
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => String((item as CustomTagItem)?.id || ""))
            .filter(Boolean);
        }
      } catch (e) {
        return [];
      }
    }
    return [];
  };

  useEffect(() => {
    if (!open) return;
    form.setFieldsValue({
      description: values.description || "",
      short_desc: values.short_desc || "",
      customTags: normalizeCustomTagsToIds(values.customTags),
    });
  }, [form, open, values]);

  return (
    <Modal
      open={open}
      title={i18n.text("extensions.publishButton.settings.title")}
      onCancel={onCancel}
      onOk={async () => {
        const nextValues = await form.validateFields();
        if (!extensionId) {
          onOk?.(nextValues);
          return;
        }
        const customTagList = (nextValues.customTags || []).map((id) => {
          const tagMeta = systemTagMap.get(String(id));
          return {
            id: String(id),
            name: tagMeta?.name || String(id),
            color: tagMeta?.color || "",
          };
        });

        setSubmitting(true);
        try {
          const resp = await requests.put(`app/extension/${extensionId}/meta`, {
            description: nextValues.description || "",
            short_desc: nextValues.short_desc || "",
            customTags: JSON.stringify(customTagList),
          });
          if (!resp.isOk) {
            message.error(resp.message || i18n.text("common.error.unknown"));
            return;
          }
          message.success(i18n.text("common.save.success"));
          onSaved?.();
          onCancel();
        } finally {
          setSubmitting(false);
        }
      }}
      destroyOnClose={true}
      maskClosable={false}
      confirmLoading={submitting}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      width={640}
    >
      <div className={styles.headerRow}>
        <div className={styles.headerHint}>
          {i18n.text("extensions.publishButton.field.name")}：
          {extensionName || "-"}
        </div>
      </div>
      <FatForm form={form} layout="vertical" initialValues={values}>
        <FatForm.Item
          name="description"
          label={i18n.text("extensions.publishButton.field.description")}
        >
          <Input.TextArea
            maxLength={2000}
            autoSize={{ minRows: 2, maxRows: 6 }}
          />
        </FatForm.Item>
        <FatForm.Item
          name="short_desc"
          label={i18n.text("extensions.publishButton.field.shortDesc")}
        >
          <Input maxLength={255} />
        </FatForm.Item>
        <FatForm.Item
          name="customTags"
          label={i18n.text("extensions.publishButton.field.tagIds")}
        >
          <TagsSelector />
        </FatForm.Item>
      </FatForm>
    </Modal>
  );
};

export default SettingsModal;
