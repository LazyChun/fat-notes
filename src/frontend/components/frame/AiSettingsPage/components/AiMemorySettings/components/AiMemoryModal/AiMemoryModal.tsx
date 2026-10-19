import React, { useEffect, useMemo } from "react";
import { Button, Form, Input, InputNumber, Modal, Select, Space } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import type { MemoryItem } from "reducers/settings/aiSlice";

interface AiMemoryModalProps {
  open: boolean;
  item: MemoryItem | null;
  onCancel: () => void;
  onSubmit: (item: MemoryItem) => void;
}

const AiMemoryModal = (props: AiMemoryModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;

  const title = isEdit
    ? i18n.text("ai.settings.edit.memory")
    : i18n.text("ai.settings.add.memory");

  const storageTypeOptions = useMemo(
    () => [
      { value: "markdown", label: i18n.text("ai.memory.storageType.markdown") },
      { value: "vector", label: i18n.text("ai.memory.storageType.vector") },
    ],
    [i18n],
  );

  const typeOptions = useMemo(
    () => [
      { value: "long", label: i18n.text("ai.memory.type.long") },
      { value: "short", label: i18n.text("ai.memory.type.short") },
      { value: "temp", label: i18n.text("ai.memory.type.temp") },
    ],
    [i18n],
  );

  const expirationUnitOptions = useMemo(
    () => [
      { value: "s", label: i18n.text("ai.memory.expirationUnit.s") },
      { value: "min", label: i18n.text("ai.memory.expirationUnit.min") },
      { value: "h", label: i18n.text("ai.memory.expirationUnit.h") },
      { value: "d", label: i18n.text("ai.memory.expirationUnit.d") },
      { value: "m", label: i18n.text("ai.memory.expirationUnit.m") },
      { value: "y", label: i18n.text("ai.memory.expirationUnit.y") },
    ],
    [i18n],
  );

  useEffect(() => {
    if (!open) return;
    const mem = item || null;
    form.setFieldsValue({
      id: mem?.id,
      name: mem?.name || "",
      description: mem?.description || "",
      storageType: mem?.storageType || "markdown",
      storagePath: mem?.storagePath || "",
      type: mem?.type || "long",
      expiration: mem?.expiration,
      expirationUnit: mem?.expirationUnit || "s",
    });
  }, [form, item, open]);

  const handleSelectFolder = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFolder/${winUid}`);
      if (result.isOk && result.data?.path) {
        form.setFieldsValue({ storagePath: result.data.path });
      }
    } catch (error) {
      console.error("选择文件夹失败:", error);
    }
  };

  return (
    <Modal
      open={open}
      title={title}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      onCancel={onCancel}
      onOk={async () => {
        const values = await form.validateFields();
        const expiration =
          values.type === "short" && typeof values.expiration === "number"
            ? (values.expiration as number)
            : undefined;
        const payload: MemoryItem = {
          id: isEdit ? (values.id as string) : "new",
          name: values.name as string,
          description: (values.description as string) || undefined,
          storageType: values.storageType as string,
          storagePath: (values.storagePath as string) || "",
          type: values.type as string,
          expiration,
          expirationUnit:
            typeof expiration === "number"
              ? (values.expirationUnit as string) || "s"
              : undefined,
        };
        onSubmit(payload);
      }}
      destroyOnHidden={true}
      mask={{ closable: false }}
    >
      <Form form={form} style={{ marginTop: 12 }} layout="vertical">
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
          name="description"
          label={i18n.text("ai.memory.form.description")}
        >
          <Input.TextArea
            placeholder={i18n.text("ai.memory.form.description.placeholder")}
            autoSize={{ minRows: 2, maxRows: 6 }}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="storageType"
          label={i18n.text("ai.memory.form.storageType")}
          rules={[
            {
              required: true,
              message: i18n.text("ai.memory.form.storageType.required"),
            },
          ]}
        >
          <Select options={storageTypeOptions} />
        </Form.Item>

        <Form.Item label={i18n.text("ai.memory.form.storagePath")}>
          <Space.Compact style={{ width: "100%" }}>
            <Form.Item name="storagePath" noStyle={true}>
              <Input
                placeholder={i18n.text(
                  "ai.memory.form.storagePath.placeholder",
                )}
                allowClear={true}
              />
            </Form.Item>
            <Button icon={<FolderOpenOutlined />} onClick={handleSelectFolder}>
              {i18n.text("ai.memory.form.storagePath.select")}
            </Button>
          </Space.Compact>
        </Form.Item>

        <Form.Item
          name="type"
          label={i18n.text("ai.memory.form.type")}
          rules={[
            {
              required: true,
              message: i18n.text("ai.memory.form.type.required"),
            },
          ]}
        >
          <Select
            options={typeOptions}
            onChange={(value) => {
              if (value !== "short") {
                form.setFieldsValue({
                  expiration: undefined,
                  expirationUnit: undefined,
                });
                return;
              }
              const expirationUnit = form.getFieldValue("expirationUnit");
              if (!expirationUnit) form.setFieldsValue({ expirationUnit: "s" });
            }}
          />
        </Form.Item>

        <Form.Item
          noStyle={true}
          shouldUpdate={(prev, cur) => prev.type !== cur.type}
        >
          {({ getFieldValue }) => {
            const type = getFieldValue("type");
            if (type !== "short") return null;

            return (
              <Form.Item label={i18n.text("ai.memory.form.expiration")}>
                <Space.Compact>
                  <Form.Item name="expiration" noStyle={true}>
                    <InputNumber
                      min={0}
                      style={{ width: "100%" }}
                      placeholder={i18n.text(
                        "ai.memory.form.expiration.placeholder",
                      )}
                    />
                  </Form.Item>
                  <Form.Item name="expirationUnit" noStyle={true}>
                    <Select
                      options={expirationUnitOptions}
                      style={{ width: 80 }}
                    />
                  </Form.Item>
                </Space.Compact>
              </Form.Item>
            );
          }}
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AiMemoryModal;
