import React, { useEffect, useMemo } from "react";
import { Form, Input, Modal, Select } from "antd";
import { FatJsonEditor } from "components";
import { useI18n } from "hooks";
import type { AsrItem } from "reducers/settings/aiSlice";

interface AiAsrModalProps {
  open: boolean;
  item: AsrItem | null;
  onCancel: () => void;
  onSubmit: (item: AsrItem) => void;
}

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

const AiAsrModal = (props: AiAsrModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;

  const title = isEdit
    ? i18n.text("ai.settings.edit.asr")
    : i18n.text("ai.settings.add.asr");

  useEffect(() => {
    if (!open) return;
    const asr = item || null;
    const headers =
      asr?.headers &&
      typeof asr.headers === "object" &&
      !Array.isArray(asr.headers)
        ? (asr.headers as Record<string, unknown>)
        : {};
    const body =
      asr?.body && typeof asr.body === "object" && !Array.isArray(asr.body)
        ? (asr.body as Record<string, unknown>)
        : {};
    const queryHeaders =
      asr?.queryHeaders &&
      typeof asr.queryHeaders === "object" &&
      !Array.isArray(asr.queryHeaders)
        ? (asr.queryHeaders as Record<string, unknown>)
        : {};
    const queryBody =
      asr?.queryBody &&
      typeof asr.queryBody === "object" &&
      !Array.isArray(asr.queryBody)
        ? (asr.queryBody as Record<string, unknown>)
        : {};

    form.setFieldsValue({
      id: asr?.id,
      name: asr?.name || "",
      submitUrl: asr?.url || "",
      method: (asr?.method || "post").toLowerCase(),
      headers,
      body,
      queryUrl: asr?.queryUrl || "",
      queryHeaders,
      queryBody,
    });
  }, [form, item, open]);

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

  const jsonObjectRule = useMemo(() => {
    return {
      validator: async (_: unknown, value: unknown) => {
        if (!value) return;
        if (typeof value !== "object" || Array.isArray(value)) {
          throw new Error(i18n.text("ai.tts.json.invalid"));
        }
      },
    };
  }, [i18n.locale]);

  return (
    <Modal
      open={open}
      title={title}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      onCancel={onCancel}
      onOk={async () => {
        const values = await form.validateFields();
        const submitUrl = String(values.submitUrl || "");
        const queryUrl = String(values.queryUrl || "");
        const method = String(values.method || "post");
        const headers = values.headers as unknown;
        const body = values.body as unknown;
        const queryHeaders = values.queryHeaders as unknown;
        const queryBody = values.queryBody as unknown;

        const payload: AsrItem = {
          id: isEdit ? (values.id as string) : "new",
          name: values.name as string,
          url: submitUrl,
          method,
          queryUrl,
        };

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
        if (
          queryHeaders &&
          typeof queryHeaders === "object" &&
          !Array.isArray(queryHeaders) &&
          Object.keys(queryHeaders as Record<string, unknown>).length > 0
        ) {
          payload.queryHeaders = queryHeaders as Record<string, unknown>;
        }
        if (
          queryBody &&
          typeof queryBody === "object" &&
          !Array.isArray(queryBody) &&
          Object.keys(queryBody as Record<string, unknown>).length > 0
        ) {
          payload.queryBody = queryBody as Record<string, unknown>;
        }

        onSubmit(payload);
      }}
      destroyOnClose={true}
      maskClosable={false}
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
          />
        </Form.Item>

        <Form.Item
          name="submitUrl"
          label={i18n.text("ai.asr.field.submitUrl")}
          rules={[
            {
              required: true,
              message: i18n.text("ai.settings.form.url.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("ai.asr.field.submitUrl.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item name="method" label={i18n.text("ai.mcp.field.method")}>
          <Select options={methodOptions} />
        </Form.Item>

        <Form.Item
          name="headers"
          label={i18n.text("ai.asr.field.submitHeaders")}
          extra={i18n.text("ai.asr.field.submitHeaders.placeholder")}
          rules={[jsonObjectRule]}
          valuePropName="value"
          trigger="onChange"
        >
          <JsonFormEditor />
        </Form.Item>

        <Form.Item
          name="body"
          label={i18n.text("ai.asr.field.submitBody")}
          extra={i18n.text("ai.asr.field.submitBody.placeholder")}
          rules={[jsonObjectRule]}
          valuePropName="value"
          trigger="onChange"
        >
          <JsonFormEditor />
        </Form.Item>

        <Form.Item
          name="queryUrl"
          label={i18n.text("ai.asr.field.queryUrl")}
          rules={[
            {
              required: true,
              message: i18n.text("ai.settings.form.url.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("ai.asr.field.queryUrl.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="queryHeaders"
          label={i18n.text("ai.asr.field.queryHeaders")}
          extra={i18n.text("ai.asr.field.queryHeaders.placeholder")}
          rules={[jsonObjectRule]}
          valuePropName="value"
          trigger="onChange"
        >
          <JsonFormEditor />
        </Form.Item>

        <Form.Item
          name="queryBody"
          label={i18n.text("ai.asr.field.queryBody")}
          extra={i18n.text("ai.asr.field.queryBody.placeholder")}
          rules={[jsonObjectRule]}
          valuePropName="value"
          trigger="onChange"
        >
          <JsonFormEditor />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AiAsrModal;
