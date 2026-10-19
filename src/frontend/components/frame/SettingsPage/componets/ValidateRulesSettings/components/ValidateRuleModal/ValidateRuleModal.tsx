import React, { useEffect } from "react";
import { Form, Input, Modal } from "antd";
import { useI18n } from "hooks";
import type { ValidateRuleItem } from "reducers/settings/componentConfSlice";
import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";

loader.config({ monaco });

// errorMsg 为 errorMessage 字段的值
const DEFAULT_VALIDATE_FN_EXAMPLE = `(_rule, oldValue,errorMsg) => { 
  if (!oldValue) {
    return Promise.reject(errorMsg || "校验失败");
  }
  return Promise.resolve();
};`;

interface ValidateRuleModalProps {
  open: boolean;
  item: ValidateRuleItem | null;
  onCancel: () => void;
  onSubmit: (item: ValidateRuleItem) => void;
}

interface ValidateFnEditorProps {
  value?: string;
  onChange?: (value: string) => void;
}

const ValidateFnEditor = (props: ValidateFnEditorProps) => {
  const { value, onChange } = props;
  return (
    <div
      style={{
        border: "1px solid #d9d9d9",
        borderRadius: 6,
        overflow: "hidden",
      }}
    >
      <Editor
        height="280px"
        defaultLanguage="javascript"
        value={value || ""}
        onChange={(v) => onChange?.(v || "")}
        options={{
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 12,
          tabSize: 2,
          automaticLayout: true,
          wordWrap: "on",
        }}
      />
    </div>
  );
};

const ValidateRuleModal = (props: ValidateRuleModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;
  const title = isEdit
    ? i18n.text("components.validateRules.edit")
    : i18n.text("components.validateRules.add");

  useEffect(() => {
    if (!open) return;
    const model = item || null;
    form.setFieldsValue({
      id: model?.id,
      name: model?.name || "",
      description: model?.description || "",
      errorMessage: model?.errorMessage || "",
      validateFn:
        model?.validateFn || (item ? "" : DEFAULT_VALIDATE_FN_EXAMPLE),
    });
  }, [form, item, open]);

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
          errorMessage?: string;
          validateFn?: string;
        };
        const payload: ValidateRuleItem = {
          id: isEdit ? (values.id as string) : "new",
          name: (values.name || "") as string,
          description: (values.description || "").trim() || null,
          errorMessage: (values.errorMessage || "").trim() || null,
          validateFn: (values.validateFn || "") as string,
        };
        onSubmit(payload);
      }}
      width={900}
      destroyOnHidden={true}
      mask={{ closable: false }}
    >
      <Form form={form} layout="vertical">
        <Form.Item name="id" hidden={true}>
          <Input />
        </Form.Item>

        <Form.Item
          name="name"
          label={i18n.text("components.validateRules.field.name")}
          rules={[
            {
              required: true,
              message: i18n.text(
                "components.validateRules.field.name.required",
              ),
            },
          ]}
        >
          <Input
            placeholder={i18n.text(
              "components.validateRules.field.name.placeholder",
            )}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="description"
          label={i18n.text("components.validateRules.field.description")}
        >
          <Input.TextArea
            placeholder={i18n.text(
              "components.validateRules.field.description.placeholder",
            )}
            allowClear={true}
            autoSize={{ minRows: 2, maxRows: 4 }}
          />
        </Form.Item>

        <Form.Item
          name="errorMessage"
          label={i18n.text("components.validateRules.field.errorMessage")}
        >
          <Input
            placeholder={i18n.text(
              "components.validateRules.field.errorMessage.placeholder",
            )}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="validateFn"
          label={i18n.text("components.validateRules.field.validateFn")}
          rules={[
            {
              required: true,
              message: i18n.text(
                "components.validateRules.field.validateFn.required",
              ),
            },
          ]}
        >
          <ValidateFnEditor />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default ValidateRuleModal;
