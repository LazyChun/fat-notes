import React, { useEffect } from "react";
import { Form, Input, Modal, Upload, message } from "antd";
import { useI18n } from "hooks";
import type {
  IconItem,
  IconSourceType,
} from "reducers/settings/componentConfSlice";
import requests from "@/utils/requests";

interface IconModalProps {
  open: boolean;
  item: IconItem | null;
  onCancel: () => void;
  onSubmit: (item: IconItem) => void;
}

const IconModal = (props: IconModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;
  const title = isEdit
    ? i18n.text("components.icons.edit")
    : i18n.text("components.icons.add");

  useEffect(() => {
    if (!open) return;
    const model = item || null;
    form.setFieldsValue({
      id: model?.id,
      name: model?.name || "",
      description: model?.description || "",
      icon: model?.icon || "",
    });
  }, [form, item, open]);

  const iconLabel = (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <span>{i18n.text("components.icons.field.icon")}</span>
      <Form.Item noStyle shouldUpdate>
        {() => {
          const svg = (form.getFieldValue("icon") as string | undefined) || "";
          return (
            <span
              style={{
                width: 24,
                height: 24,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid #d9d9d9",
                borderRadius: 6,
                overflow: "hidden",
                background: "#fff",
              }}
              dangerouslySetInnerHTML={{ __html: svg.trim() ? svg : "-" }}
            />
          );
        }}
      </Form.Item>
    </div>
  );

  return (
    <Modal
      open={open}
      title={title}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      onCancel={onCancel}
      onOk={async () => {
        await form.validateFields();
        const values = form.getFieldsValue(true) as {
          id?: string;
          name?: string;
          description?: string;
          icon?: string;
        };
        const payload: IconItem = {
          id: isEdit ? (values.id as string) : "new",
          name: (values.name || "") as string,
          description: (values.description || "").trim() || null,
          iconType: (isEdit ? item?.iconType : "custom") as IconSourceType,
          icon: (values.icon || "").trim() || null,
        };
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
          label={i18n.text("components.icons.field.name")}
          rules={[
            {
              required: true,
              message: i18n.text("components.icons.field.name.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("components.icons.field.name.placeholder")}
            allowClear
          />
        </Form.Item>

        <Form.Item
          name="description"
          label={i18n.text("components.icons.field.description")}
        >
          <Input.TextArea
            placeholder={i18n.text(
              "components.icons.field.description.placeholder",
            )}
            allowClear={true}
            autoSize={{ minRows: 2, maxRows: 4 }}
          />
        </Form.Item>

        <Form.Item name="icon" hidden={true}>
          <Input />
        </Form.Item>

        <Form.Item label={iconLabel}>
          <Upload.Dragger
            accept=".svg,image/*"
            multiple={false}
            showUploadList={false}
            beforeUpload={async (file) => {
              try {
                const fd = new FormData();
                fd.append("file", file);
                const data = await requests.post<{ svg: string }>(
                  "/app/componentConf/icons/upload",
                  fd,
                );
                if (!data.isOk) {
                  throw new Error(data.message || "Upload failed");
                }
                const svg = (data.data?.svg || "").trim();
                if (!svg) {
                  throw new Error(i18n.text("common.error.unknown"));
                }
                form.setFieldValue("icon", svg);
                message.success(i18n.text("components.icons.upload.success"));
              } catch (e) {
                const msg =
                  e instanceof Error
                    ? e.message
                    : i18n.text("common.error.unknown");
                message.error(msg);
              }
              return false;
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>
                  {i18n.text("components.icons.upload")}
                </div>
                <div style={{ color: "rgba(0, 0, 0, 0.45)" }}>
                  {i18n.text("components.icons.upload.tip")}
                </div>
              </div>
            </div>
          </Upload.Dragger>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default IconModal;
