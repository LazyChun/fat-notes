import React, { useEffect, useMemo } from "react";
import { Form, Input, Modal, Select } from "antd";
import { FatJsonEditor } from "components";
import { useI18n } from "hooks";
import type { TtsItem } from "reducers/settings/aiSlice";

interface AiTtsModalProps {
  open: boolean;
  item: TtsItem | null;
  onCancel: () => void;
  onSubmit: (item: TtsItem) => void;
}

type TtsType = "system" | "custom" | string;

const SYSTEM_TTS_ID = "system_tts";

interface JsonFormEditorProps {
  value?: unknown;
  onChange?: (value: object) => void;
}

const JsonFormEditor = (props: JsonFormEditorProps) => {
  const value =
    props.value &&
    typeof props.value === "object" &&
    !Array.isArray(props.value)
      ? (props.value as Record<string, unknown>)
      : {};
  return (
    <FatJsonEditor
      collapse={true}
      rootName=""
      value={value}
      onChange={(json) => props.onChange?.(json)}
    />
  );
};

const AiTtsModal = (props: AiTtsModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;

  const title = isEdit
    ? i18n.text("ai.settings.edit.tts")
    : i18n.text("ai.settings.add.tts");

  useEffect(() => {
    if (!open) return;
    const tts = item || null;
    const sysParams =
      tts?.sysParams &&
      typeof tts.sysParams === "object" &&
      !Array.isArray(tts.sysParams)
        ? (tts.sysParams as Record<string, unknown>)
        : {};
    const headers =
      tts?.headers &&
      typeof tts.headers === "object" &&
      !Array.isArray(tts.headers)
        ? (tts.headers as Record<string, unknown>)
        : {};
    const body =
      tts?.body && typeof tts.body === "object" && !Array.isArray(tts.body)
        ? (tts.body as Record<string, unknown>)
        : {};

    form.setFieldsValue({
      id: tts?.id,
      name: tts?.name || "",
      type: (tts?.type as TtsType) || "system",
      sysParams,
      url: tts?.url || "",
      method: (tts?.method || "post").toLowerCase(),
      headers,
      body,
    });
  }, [form, item, open]);

  const typeValue = Form.useWatch("type", form) as TtsType | undefined;

  const typeOptions = useMemo(
    () => [
      { label: i18n.text("ai.tts.type.system"), value: "system" },
      { label: i18n.text("ai.tts.type.custom"), value: "custom" },
    ],
    [i18n.locale],
  );

  const methodOptions = useMemo(
    () => [
      { label: "POST", value: "post" },
      { label: "GET", value: "get" },
      { label: "PUT", value: "put" },
      { label: "DELETE", value: "delete" },
      { label: "PATCH", value: "patch" },
      { label: "HEAD", value: "head" },
    ],
    [],
  );

  return (
    <Modal
      open={open}
      title={title}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      onCancel={onCancel}
      onOk={async () => {
        const values = await form.validateFields();
        const type = String(values.type || "system") as TtsType;
        const headers = values.headers as unknown;
        const body = values.body as unknown;

        const payload: TtsItem = {
          id: isEdit ? (values.id as string) : "new",
          name: values.name as string,
          type,
        };

        if (type === "system") {
          const sysParams = values.sysParams as unknown;
          if (
            sysParams &&
            typeof sysParams === "object" &&
            !Array.isArray(sysParams) &&
            Object.keys(sysParams as Record<string, unknown>).length > 0
          ) {
            payload.sysParams = sysParams as Record<string, unknown>;
          }
        }

        if (type === "custom") {
          payload.url = (values.url as string) || "";
          payload.method = (values.method as string) || "post";

          if (
            headers &&
            typeof headers === "object" &&
            !Array.isArray(headers) &&
            Object.keys(headers as Record<string, unknown>).length > 0
          ) {
            payload.headers = headers as Record<string, unknown>;
          }
          if (
            body &&
            typeof body === "object" &&
            !Array.isArray(body) &&
            Object.keys(body as Record<string, unknown>).length > 0
          ) {
            payload.body = body as Record<string, unknown>;
          }
        }

        onSubmit(payload);
      }}
      destroyOnHidden={true}
      mask={{ closable: false }}
    >
      <Form form={form} layout="vertical">
        <Form.Item name="id" hidden={true}>
          <Input />
        </Form.Item>

        <Form.Item
          name="name"
          label={i18n.text("ai.settings.form.name")}
          rules={[
            {
              required: true,
              message: i18n.text("ai.settings.form.name.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("ai.settings.form.name.placeholder")}
            allowClear={true}
            disabled={item?.id === SYSTEM_TTS_ID}
          />
        </Form.Item>

        <Form.Item
          name="type"
          label={i18n.text("common.type")}
          rules={[
            {
              required: true,
              message: i18n.text("common.select.placeohoder"),
            },
          ]}
        >
          <Select options={typeOptions} disabled={item?.id === SYSTEM_TTS_ID} />
        </Form.Item>

        {typeValue === "system" ? (
          <Form.Item
            name="sysParams"
            label={i18n.text("ai.tts.field.sysParams")}
            extra={i18n.text("ai.tts.field.sysParams.placeholder")}
            valuePropName="value"
            trigger="onChange"
          >
            <JsonFormEditor />
          </Form.Item>
        ) : null}

        {typeValue === "custom" ? (
          <>
            <Form.Item
              name="url"
              label={i18n.text("ai.settings.column.url")}
              rules={[
                {
                  required: true,
                  message: i18n.text("ai.settings.form.url.required"),
                },
              ]}
            >
              <Input
                placeholder={i18n.text("ai.settings.form.url.placeholder")}
                allowClear={true}
              />
            </Form.Item>

            <Form.Item name="method" label={i18n.text("ai.mcp.field.method")}>
              <Select options={methodOptions} />
            </Form.Item>

            <Form.Item
              name="headers"
              label={i18n.text("ai.tts.field.headers")}
              extra={i18n.text("ai.tts.field.headers.placeholder")}
              rules={[
                {
                  validator: async (_, value) => {
                    if (!value) return;
                    if (typeof value !== "object" || Array.isArray(value)) {
                      throw new Error(i18n.text("ai.tts.json.invalid"));
                    }
                  },
                },
              ]}
              valuePropName="value"
              trigger="onChange"
            >
              <JsonFormEditor />
            </Form.Item>

            <Form.Item
              name="body"
              label={i18n.text("ai.tts.field.body")}
              extra={i18n.text("ai.tts.field.body.placeholder")}
              rules={[
                {
                  validator: async (_, value) => {
                    if (!value) return;
                    if (typeof value !== "object" || Array.isArray(value)) {
                      throw new Error(i18n.text("ai.tts.json.invalid"));
                    }
                  },
                },
              ]}
              valuePropName="value"
              trigger="onChange"
            >
              <JsonFormEditor />
            </Form.Item>
          </>
        ) : null}
      </Form>
    </Modal>
  );
};

export default AiTtsModal;
