import React from "react";
import { Modal, Input, Space, Button, FormInstance } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { FatForm, TagsSelector } from "components";

interface AssetCategoryModalProps {
  visible: boolean;
  editingId: string | null;
  form: FormInstance;
  onCancel: () => void;
  onOk: () => void;
  onSelectFolder: () => void;
}

const FolderSelector: React.FC<{
  value?: string;
  onChange?: (val: string) => void;
  onSelectFolder: () => void;
  i18n: any;
}> = ({ value, onChange, onSelectFolder, i18n }) => {
  return value ? (
    <Space.Compact style={{ width: "100%" }}>
      <Input disabled value={value} />
      <Button
        icon={<FolderOpenOutlined />}
        onClick={onSelectFolder}
        style={{ height: "auto" }}
      />
    </Space.Compact>
  ) : (
    <Button
      onClick={onSelectFolder}
      icon={<FolderOpenOutlined />}
      style={{ width: "100%" }}
    >
      {i18n.text("common.asset.selectFolder")}
    </Button>
  );
};

const AssetCategoryModal: React.FC<AssetCategoryModalProps> = ({
  visible,
  editingId,
  form,
  onCancel,
  onOk,
  onSelectFolder,
}) => {
  const i18n = useI18n();

  return (
    <Modal
      title={editingId ? i18n.text("common.edit") : i18n.text("common.add")}
      open={visible}
      onOk={onOk}
      onCancel={onCancel}
      destroyOnHidden={true}
    >
      <FatForm style={{ marginTop: 24 }} form={form}>
        <FatForm.Item
          name="name"
          label={i18n.text("common.name")}
          rules={[
            { required: true, message: i18n.text("common.asset.name.empty") },
          ]}
        >
          <Input placeholder={i18n.text("common.asset.name.placeholder")} />
        </FatForm.Item>

        <FatForm.Item
          name="target_folder"
          label={i18n.text("common.folder")}
          rules={[
            { required: true, message: i18n.text("common.asset.folder.empty") },
          ]}
        >
          <FolderSelector onSelectFolder={onSelectFolder} i18n={i18n} />
        </FatForm.Item>
        <FatForm.Item name="tags" label={i18n.text("common.tags")}>
          <TagsSelector />
        </FatForm.Item>
        <FatForm.Item name="description" label={i18n.text("common.desc")}>
          <Input.TextArea
            placeholder={i18n.text("common.asset.desc.placeholder")}
          />
        </FatForm.Item>
      </FatForm>
    </Modal>
  );
};

export default AssetCategoryModal;
