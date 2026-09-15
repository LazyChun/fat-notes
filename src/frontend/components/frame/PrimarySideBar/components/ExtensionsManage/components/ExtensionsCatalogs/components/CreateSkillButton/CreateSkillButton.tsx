import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "./CreateSkillButton.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { Form, Input, Modal, Radio, Upload, message } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import type { UploadFile } from "antd";

export interface CustomSkillItem {
  id: string;
  name: string;
  description: string | null;
}

type CreateSkillMode = "custom" | "local" | "url";

interface CreateSkillButtonProps {
  onCreated: (item: CustomSkillItem) => void;
}

const CreateSkillButton: React.FC<CreateSkillButtonProps> = (props) => {
  const { onCreated } = props;
  const i18n = useI18n();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [mode, setMode] = useState<CreateSkillMode>("custom");
  const [zipFileList, setZipFileList] = useState<UploadFile[]>([]);
  const [folderFiles, setFolderFiles] = useState<File[]>([]);
  const [folderLabel, setFolderLabel] = useState("");
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    const input = folderInputRef.current;
    if (!input) return;
    input.setAttribute("webkitdirectory", "");
    input.setAttribute("directory", "");
  }, []);

  const localType = useMemo(() => {
    if (zipFileList.length > 0) return "zip";
    if (folderFiles.length > 0) return "folder";
    return "";
  }, [zipFileList, folderFiles]);

  const stopMouseEvent = (e: unknown) => {
    if (!e || typeof e !== "object") return;
    const ev = e as {
      stopPropagation?: () => void;
      preventDefault?: () => void;
    };
    ev.stopPropagation?.();
    ev.preventDefault?.();
  };

  const resetLocalSelection = () => {
    setZipFileList([]);
    setFolderFiles([]);
    setFolderLabel("");
    if (folderInputRef.current) {
      folderInputRef.current.value = "";
    }
  };

  const resetAll = () => {
    form.resetFields();
    setMode("custom");
    resetLocalSelection();
  };

  const buildFormData = (values: {
    name?: string;
    description?: string;
    url?: string;
  }) => {
    const fd = new FormData();
    fd.append("mode", mode);
    if (mode === "custom") {
      fd.append("name", String(values.name || "").trim());
      fd.append("description", String(values.description || "").trim());
      return fd;
    }
    if (mode === "url") {
      fd.append("url", String(values.url || "").trim());
      fd.append("description", String(values.description || "").trim());
      return fd;
    }
    fd.append("description", String(values.description || "").trim());
    if (localType === "zip") {
      const zipFile = zipFileList[0]?.originFileObj;
      if (zipFile) {
        fd.append("zipFile", zipFile);
      }
      return fd;
    }
    if (localType === "folder") {
      fd.append("folderName", folderLabel);
      folderFiles.forEach((file) => {
        const relativePath = file.webkitRelativePath || file.name;
        fd.append("files", file, relativePath);
      });
      return fd;
    }
    return fd;
  };

  return (
    <>
      <span className={styles.trigger}>
        <Tip
          type="tooltip"
          text={i18n.text("extensions.catalog.customSkills.add")}
        >
          <Icon
            button
            size={14}
            type={IconType.ADD}
            onClick={(e) => {
              stopMouseEvent(e);
              setOpen(true);
            }}
          />
        </Tip>
      </span>
      <Modal
        open={open}
        title={i18n.text("extensions.catalog.customSkills.create.title")}
        okText={i18n.text("common.ok")}
        cancelText={i18n.text("common.cancel")}
        confirmLoading={creating}
        destroyOnClose={true}
        maskClosable={false}
        onCancel={() => {
          if (creating) return;
          setOpen(false);
          resetAll();
        }}
        onOk={async () => {
          if (creating) return;
          await form.validateFields();
          if (mode === "local" && !localType) {
            message.warning(
              i18n.text(
                "extensions.catalog.customSkills.create.local.required",
              ),
            );
            return;
          }
          const values = form.getFieldsValue(true) as {
            name?: string;
            description?: string;
            url?: string;
          };
          const fd = buildFormData(values);
          setCreating(true);
          try {
            const resp = await $.post<{
              id: string;
              name: string;
              description?: string | null;
            }>("app/extension/createSkill", fd);
            if (!resp.isOk) {
              message.error(resp.message || "error");
              return;
            }
            const item = resp.data;
            onCreated({
              id: String(item.id || "").trim(),
              name: String(item.name || "").trim(),
              description: item.description ?? null,
            });
            message.success(
              i18n.text("extensions.catalog.customSkills.create.success"),
            );
            setOpen(false);
            resetAll();
          } finally {
            setCreating(false);
          }
        }}
      >
        <Form form={form} layout="vertical" initialValues={{ mode: "custom" }}>
          <Form.Item
            label={i18n.text("extensions.catalog.customSkills.create.mode")}
          >
            <Radio.Group
              value={mode}
              onChange={(e) => {
                const nextMode = e.target.value as CreateSkillMode;
                setMode(nextMode);
                if (nextMode !== "local") {
                  resetLocalSelection();
                }
              }}
            >
              <Radio value="custom">
                {i18n.text("extensions.catalog.customSkills.mode.custom")}
              </Radio>
              <Radio value="local">
                {i18n.text("extensions.catalog.customSkills.mode.local")}
              </Radio>
              <Radio value="url">
                {i18n.text("extensions.catalog.customSkills.mode.url")}
              </Radio>
            </Radio.Group>
          </Form.Item>
          {mode === "custom" && (
            <>
              <Form.Item
                name="name"
                label={i18n.text("extensions.catalog.customSkills.field.name")}
                rules={[
                  {
                    required: true,
                    message: i18n.text(
                      "extensions.catalog.customSkills.field.name.required",
                    ),
                  },
                ]}
              >
                <Input
                  placeholder={i18n.text(
                    "extensions.catalog.customSkills.field.name.placeholder",
                  )}
                  maxLength={80}
                  allowClear
                />
              </Form.Item>
              <Form.Item
                name="description"
                label={i18n.text(
                  "extensions.catalog.customSkills.field.description",
                )}
                rules={[
                  {
                    required: true,
                    message: i18n.text(
                      "extensions.catalog.customSkills.field.description.required",
                    ),
                  },
                ]}
              >
                <Input.TextArea
                  placeholder={i18n.text(
                    "extensions.catalog.customSkills.field.description.placeholder",
                  )}
                  autoSize={{ minRows: 3, maxRows: 8 }}
                  maxLength={500}
                  allowClear
                />
              </Form.Item>
            </>
          )}
          {mode === "local" && (
            <div className={styles.localUploadBox}>
              <Upload.Dragger
                accept=".zip"
                fileList={zipFileList}
                maxCount={1}
                multiple={false}
                beforeUpload={(file) => {
                  setFolderFiles([]);
                  setFolderLabel("");
                  setZipFileList([file]);
                  return false;
                }}
                onRemove={() => {
                  setZipFileList([]);
                }}
              >
                <p className="ant-upload-drag-icon">
                  <InboxOutlined />
                </p>
                <p className="ant-upload-text">
                  {i18n.text(
                    "extensions.catalog.customSkills.field.local.placeholder",
                  )}
                </p>
                <p className="ant-upload-hint">
                  {i18n.text(
                    "extensions.catalog.customSkills.field.local.hint",
                  )}
                </p>
              </Upload.Dragger>
              <div className={styles.selectFolderRow}>
                <button
                  type="button"
                  className={styles.selectFolderBtn}
                  onClick={() => {
                    folderInputRef.current?.click();
                  }}
                >
                  {i18n.text(
                    "extensions.catalog.customSkills.field.local.selectFolder",
                  )}
                </button>
                <span className={styles.selectFolderText}>
                  {folderLabel
                    ? `${folderLabel} (${folderFiles.length})`
                    : i18n.text(
                        "extensions.catalog.customSkills.field.local.noFolder",
                      )}
                </span>
              </div>
              <input
                ref={folderInputRef}
                type="file"
                multiple={true}
                className={styles.folderInput}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  const first = files[0];
                  if (!first) {
                    setFolderFiles([]);
                    setFolderLabel("");
                    return;
                  }
                  const topFolder =
                    first.webkitRelativePath.split("/")[0] || first.name;
                  setZipFileList([]);
                  setFolderFiles(files);
                  setFolderLabel(topFolder);
                }}
              />
              <Form.Item
                name="description"
                label={i18n.text(
                  "extensions.catalog.customSkills.field.description",
                )}
              >
                <Input.TextArea
                  placeholder={i18n.text(
                    "extensions.catalog.customSkills.field.description.placeholder",
                  )}
                  autoSize={{ minRows: 2, maxRows: 6 }}
                  maxLength={500}
                  allowClear
                />
              </Form.Item>
            </div>
          )}
          {mode === "url" && (
            <>
              <Form.Item
                name="url"
                label={i18n.text("extensions.catalog.customSkills.field.url")}
                rules={[
                  {
                    required: true,
                    message: i18n.text(
                      "extensions.catalog.customSkills.field.url.required",
                    ),
                  },
                ]}
              >
                <Input
                  placeholder={i18n.text(
                    "extensions.catalog.customSkills.field.url.placeholder",
                  )}
                  allowClear
                />
              </Form.Item>
              <Form.Item
                name="description"
                label={i18n.text(
                  "extensions.catalog.customSkills.field.description",
                )}
              >
                <Input.TextArea
                  placeholder={i18n.text(
                    "extensions.catalog.customSkills.field.description.placeholder",
                  )}
                  autoSize={{ minRows: 3, maxRows: 8 }}
                  maxLength={500}
                  allowClear
                />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>
    </>
  );
};

export default CreateSkillButton;
