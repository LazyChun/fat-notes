import React from "react";
import styles from "./PublishModal.less";
import axios from "axios";
import { Input, Modal, message } from "antd";
import { FatForm, Icon, TagsSelector } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { useEffect, useMemo, useState } from "react";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchIcons,
  type IconItem,
} from "reducers/settings/componentConfSlice";
import * as AntIcons from "@ant-design/icons";
import { renderToStaticMarkup } from "react-dom/server";
import lightIcons from "../../../../../../icons/light";

export interface PublishExtensionFormValues {
  id: string;
  name: string;
  version: string;
  customTags?: string[];
  slug?: string;
  description?: string;
  short_desc?: string;
  homepage_url?: string;
  repository_url?: string;
  type?:
    | "app"
    | "func"
    | "workFlow"
    | "skill"
    | "mcpTool"
    | "mcpServer"
    | "theme"
    | string;
  visibility?: "public" | "private" | "team" | string;
  category_id?: string;
  tag_ids?: string;
  repository_ids?: string;
  license?: string;
  is_official?: boolean;
  is_featured?: boolean;
  status?:
    | "draft"
    | "pending"
    | "published"
    | "beta"
    | "stable"
    | "deprecated"
    | "archived"
    | string;
  release_notes?: string;
  changelog?: string;
  min_version?: string;
  max_version?: string;
  platform?: string;
  architecture?: string;
  dependencies?: string;
  permissions?: string;
  release_type?: "major" | "minor" | "patch" | "pre" | string;
}

export interface PublishExtensionSuccessData {
  extension?: Record<string, unknown>;
  version?: Record<string, unknown>;
  temp_file_path?: string;
  icon_path?: string;
  created?: boolean;
}

interface PublishModalProps {
  open: boolean;
  extensionId: string;
  extensionName?: string;
  extensionDescription?: string;
  initialVersion?: string;
  type: string;
  extensionIcon?: string;
  initialValues?: Partial<PublishExtensionFormValues>;
  onCancel: () => void;
  onSuccess: (result: PublishExtensionSuccessData) => void;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ICON_PREFIX = "[icon]";
const iconTypeValues = Object.values(IconType) as string[];

const antIconMap = AntIcons as unknown as Record<
  string,
  React.ComponentType<{ style?: React.CSSProperties }>
>;

const renderIconItem = (item: IconItem) => {
  if (item.icon) {
    return (
      <span
        className={styles.nameIconSvg}
        dangerouslySetInnerHTML={{ __html: String(item.icon || "") }}
      />
    );
  }
  if (item.iconType === "builtin") {
    const C = antIconMap[item.name];
    if (!C) return null;
    return <C style={{ fontSize: 16 }} />;
  }
  return null;
};

const parseIconName = (raw?: string) => {
  const value = String(raw || "").trim();
  if (!value || !value.startsWith(ICON_PREFIX)) return null;
  const iconName = value.slice(ICON_PREFIX.length).trim();
  return iconName || null;
};

const guessFileExtByMime = (mime: string) => {
  const lower = String(mime || "").toLowerCase();
  if (lower.includes("png")) return "png";
  if (lower.includes("jpeg") || lower.includes("jpg")) return "jpg";
  if (lower.includes("gif")) return "gif";
  if (lower.includes("svg")) return "svg";
  if (lower.includes("webp")) return "webp";
  return "png";
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; error?: string }
      | undefined;
    return (
      data?.message ||
      data?.error ||
      error.message ||
      error.response?.statusText ||
      fallback
    );
  }
  if (error instanceof Error) return error.message || fallback;
  return fallback;
};

const svgStringToFile = (svg: string) => {
  const svgBlob = new Blob([svg], { type: "image/svg+xml" });
  return new File([svgBlob], "icon.svg", { type: "image/svg+xml" });
};

const renderBuiltinIconToSvgFile = (iconComponentName?: string) => {
  const iconName = String(iconComponentName || "").trim();
  if (!iconName) return null;
  const IconComponent = antIconMap[iconName];
  if (!IconComponent) return null;
  const svgMarkup = renderToStaticMarkup(<IconComponent />);
  if (!svgMarkup.toLowerCase().includes("<svg")) return null;
  return svgStringToFile(svgMarkup);
};

const renderLocalIconTypeToSvgFile = async (iconTypeName?: string) => {
  const iconType = String(iconTypeName || "").trim();
  if (!iconType) return null;
  if (!iconTypeValues.includes(iconType)) return null;
  const iconSrc = lightIcons[iconType as keyof typeof lightIcons];
  const iconUrl = String(iconSrc || "").trim();
  if (!iconUrl) return null;
  try {
    const resp = await fetch(iconUrl);
    if (!resp.ok) return null;
    const svgText = await resp.text();
    if (!svgText.toLowerCase().includes("<svg")) return null;
    return svgStringToFile(svgText);
  } catch {
    return null;
  }
};

const PublishModal: React.FC<PublishModalProps> = (props) => {
  const {
    open,
    extensionId,
    extensionName,
    extensionDescription,
    initialVersion,
    initialValues,
    onCancel,
    onSuccess,
  } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [form] = FatForm.useForm<PublishExtensionFormValues>();
  const [publishing, setPublishing] = useState(false);
  const systemTags = useAppSelector((state) => state.systemData.tags);
  const {
    icons: customIcons,
    didLoadIcons,
    loadingIcons,
  } = useAppSelector((state) => state.componentConf);

  useEffect(() => {
    if (didLoadIcons) return;
    if (loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, dispatch, loadingIcons]);

  const systemTagMap = useMemo(() => {
    const map = new Map<string, { name: string; color?: string | null }>();
    (systemTags || []).forEach((tag) => {
      map.set(String(tag.id), {
        name: String(tag.name || ""),
        color: tag.color || "",
      });
    });
    return map;
  }, [systemTags]);

  const mergedInitialValues = useMemo<PublishExtensionFormValues>(() => {
    const initialCustomTags = initialValues.customTags;
    return {
      id: String(extensionId || "").trim(),
      name: String(extensionName || "").trim(),
      version: String(initialVersion || "").trim() || "1.0.0",
      type: props.type,
      visibility: "public",
      status: "pending",
      release_type: "minor",
      is_official: false,
      is_featured: false,
      description: String(extensionDescription || "").trim(),
      short_desc: "",
      min_version: "",
      max_version: "",
      changelog: "",
      customTags: initialCustomTags,
      ...initialValues,
    };
  }, [
    extensionId,
    extensionName,
    extensionDescription,
    initialVersion,
    initialValues,
  ]);

  const nameInputIconNode = useMemo(() => {
    const iconRaw = String(props.extensionIcon || "").trim();
    if (!iconRaw) {
      const fallbackText =
        Array.from(String(extensionName || "").trim())[0] || "?";
      return <span className={styles.nameIconFallback}>{fallbackText}</span>;
    }

    const rawLower = iconRaw.toLowerCase();
    if (rawLower.includes("<svg")) {
      return (
        <span
          className={styles.nameIconSvg}
          dangerouslySetInnerHTML={{ __html: iconRaw }}
        />
      );
    }

    const iconName = parseIconName(iconRaw);
    if (iconName) {
      const list = Array.isArray(customIcons) ? customIcons : [];
      const hitByName = list.find((it) => it.name === iconName);
      if (hitByName) return renderIconItem(hitByName);
      const hitById = list.find((it) => it.id === iconName);
      if (hitById) return renderIconItem(hitById);
      if (iconTypeValues.includes(iconName)) {
        return <Icon type={iconName as IconType} size={16} />;
      }
    }

    return (
      <img
        src={iconRaw}
        alt=""
        className={styles.nameIconImage}
        onError={(e) => {
          const target = e.currentTarget;
          target.style.display = "none";
        }}
      />
    );
  }, [customIcons, extensionName, props.extensionIcon]);

  useEffect(() => {
    if (!open) return;
    form.setFieldsValue(mergedInitialValues);
  }, [form, mergedInitialValues, open]);

  const resetState = () => {
    form.resetFields();
  };

  const handleClose = () => {
    resetState();
    onCancel();
  };

  const handlePublish = async () => {
    try {
      const values = await form.validateFields();
      setPublishing(true);
      const formData = new FormData();
      formData.append("id", String(values.id || "").trim());
      formData.append("name", String(values.name || "").trim());
      formData.append("version", String(values.version || "").trim());

      const customTagIds = Array.isArray(values.customTags)
        ? values.customTags
        : [];
      const customTags = customTagIds.map((id) => {
        const tagMeta = systemTagMap.get(String(id));
        return {
          id: String(id),
          name: tagMeta?.name || String(id),
          color: tagMeta?.color || "",
        };
      });

      const optionalValues = {
        description: String(values.description || "").trim(),
        short_desc: String(values.short_desc || "").trim(),
        min_version: String(values.min_version || "").trim(),
        max_version: String(values.max_version || "").trim(),
        changelog: String(values.changelog || "").trim(),
        custom_tags: customTags.length > 0 ? JSON.stringify(customTags) : "",
        type: values.type,
      };
      Object.entries(optionalValues).forEach(([key, value]) => {
        if (value) formData.append(key, String(value));
      });

      const buildIconUploadFile = async () => {
        const iconRaw = String(props.extensionIcon || "").trim();
        if (!iconRaw) {
          return null;
        }

        if (iconRaw.toLowerCase().startsWith("<svg")) {
          return svgStringToFile(iconRaw);
        }

        const iconName = parseIconName(iconRaw);
        if (iconName) {
          const findIcon = (list: IconItem[]) =>
            list.find((it) => it.name === iconName || it.id === iconName);
          let list = Array.isArray(customIcons) ? customIcons : [];
          let hit = findIcon(list);
          if (!hit) {
            const action = await dispatch(fetchIcons());
            if (fetchIcons.fulfilled.match(action)) {
              list = action.payload || [];
              hit = findIcon(list);
            }
          }
          const svgText = String(hit?.icon || "").trim();
          if (svgText.toLowerCase().includes("<svg")) {
            return svgStringToFile(svgText);
          }
          if (hit?.iconType === "builtin") {
            return renderBuiltinIconToSvgFile(hit.name);
          }
          if (iconTypeValues.includes(iconName)) {
            return renderLocalIconTypeToSvgFile(iconName);
          }
          return renderBuiltinIconToSvgFile(iconName);
        }
        if (iconTypeValues.includes(iconRaw)) {
          return renderLocalIconTypeToSvgFile(iconRaw);
        }
        try {
          const resp = await fetch(iconRaw);
          if (!resp.ok) {
            console.log("fetch failed, status:", resp.status);
            return null;
          }
          const blob = await resp.blob();
          const ext = guessFileExtByMime(blob.type);
          const contentType = blob.type || "image/png";
          return new File([blob], `icon.${ext}`, { type: contentType });
        } catch (err) {
          console.log("fetch catch err:", err);
          return null;
        }
      };

      const iconUploadFile = await buildIconUploadFile();
      if (iconUploadFile) {
        formData.append("icon", iconUploadFile);
      }
      const resp = await $.post<PublishExtensionSuccessData>(
        "app/extension/publishExtension",
        formData,
      );

      if (!resp.isOk) {
        message.error(
          String(resp.message || "").trim() ||
            i18n.text("extensions.publishButton.publish.failed"),
        );
        return;
      }

      message.success(i18n.text("extensions.publishButton.publish.success"));
      onSuccess(resp.data || {});
      resetState();
    } catch (error: unknown) {
      const err = error as { errorFields?: unknown };
      if (err.errorFields) return;
      message.error(
        getErrorMessage(
          error,
          i18n.text("extensions.publishButton.publish.error"),
        ),
      );
    } finally {
      setPublishing(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        title={i18n.text("extensions.publishButton.modal.title")}
        onCancel={handleClose}
        onOk={handlePublish}
        confirmLoading={publishing}
        destroyOnClose={true}
        maskClosable={false}
        okText={i18n.text("extensions.publishButton.modal.submit")}
        cancelText={i18n.text("common.cancel")}
        width={640}
      >
        <FatForm
          form={form}
          style={{ marginTop: 16 }}
          initialValues={mergedInitialValues}
          className={styles.form}
        >
          <FatForm.Item
            name="id"
            hidden={true}
            rules={[
              {
                required: true,
                message: i18n.text(
                  "extensions.publishButton.field.id.required",
                ),
              },
              {
                validator: async (_, value) => {
                  const raw = String(value || "").trim();
                  if (!raw || UUID_REGEX.test(raw)) return;
                  throw new Error(
                    i18n.text("extensions.publishButton.field.id.invalid"),
                  );
                },
              },
            ]}
          >
            <Input />
          </FatForm.Item>

          <FatForm.Item name="type" hidden={true}>
            <Input />
          </FatForm.Item>

          <FatForm.Item
            name="name"
            label={i18n.text("extensions.publishButton.field.name")}
            rules={[
              {
                required: true,
                message: i18n.text(
                  "extensions.publishButton.field.name.required",
                ),
              },
            ]}
          >
            <Input maxLength={100} disabled suffix={nameInputIconNode} />
          </FatForm.Item>

          <FatForm.Item
            name="description"
            label={i18n.text("extensions.publishButton.field.description")}
          >
            <Input.TextArea
              maxLength={2000}
              disabled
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
            name="min_version"
            label={i18n.text("extensions.publishButton.field.minVersion")}
          >
            <Input maxLength={50} />
          </FatForm.Item>

          <FatForm.Item
            name="max_version"
            label={i18n.text("extensions.publishButton.field.maxVersion")}
          >
            <Input maxLength={50} />
          </FatForm.Item>

          <FatForm.Item
            name="version"
            label={i18n.text("extensions.publishButton.field.version")}
            rules={[
              {
                required: true,
                message: i18n.text(
                  "extensions.publishButton.field.version.required",
                ),
              },
            ]}
          >
            <Input maxLength={50} />
          </FatForm.Item>

          <FatForm.Item
            name="changelog"
            label={i18n.text("extensions.publishButton.field.changelog")}
            rules={[
              {
                required: true,
                message: i18n.text(
                  "extensions.publishButton.field.changelog.required",
                ),
              },
            ]}
          >
            <Input.TextArea
              maxLength={4000}
              autoSize={{ minRows: 3, maxRows: 8 }}
            />
          </FatForm.Item>

          <FatForm.Item
            name="customTags"
            label={i18n.text("extensions.publishButton.field.customTags")}
          >
            <TagsSelector />
          </FatForm.Item>
        </FatForm>
      </Modal>
    </>
  );
};

export default PublishModal;
