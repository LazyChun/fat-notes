import React from "react";
import { EasyVarInput, FatForm } from "components";
import { useI18n } from "hooks";
import { Button, Dropdown, Tooltip } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";

interface DocumentPathInputProps {
  value: string;
  vars: LogicFlow.VarItem[];
  onChange: (value: string) => void;
}

const DocumentPathInput = (props: DocumentPathInputProps) => {
  const { value, vars, onChange } = props;
  const i18n = useI18n();

  const handleSelectFolder = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFolder/${winUid}`);
      if (result.isOk && result.data?.path) {
        onChange(result.data.path);
      }
    } catch (error) {
      console.error("选择文件夹失败:", error);
    }
  };

  const handleSelectFile = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFile/${winUid}`);
      if (result.isOk && result.data?.path) {
        onChange(result.data.path);
      }
    } catch (error) {
      console.error("选择文件失败:", error);
    }
  };

  const menuItems = [
    {
      key: "file",
      label: i18n.text(
        "block.flow.node.config.documentExtractor.documentPath.selectFile",
      ),
      onClick: handleSelectFile,
    },
    {
      key: "folder",
      label: i18n.text(
        "block.flow.node.config.documentExtractor.documentPath.selectFolder",
      ),
      onClick: handleSelectFolder,
    },
  ];

  return (
    <FatForm.Item
      label={i18n.text(
        "block.flow.node.config.documentExtractor.documentPath",
      )}
    >
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <div style={{ flex: 1 }}>
          <EasyVarInput
            vars={vars}
            size="small"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={i18n.text(
              "block.flow.node.config.documentExtractor.documentPath.placeholder",
            )}
          />
        </div>
        <Dropdown menu={{ items: menuItems }} trigger={["click"]}>
          <Tooltip
            title={i18n.text(
              "block.flow.node.config.documentExtractor.documentPath.selectPath",
            )}
          >
            <Button size="small" icon={<FolderOpenOutlined />} />
          </Tooltip>
        </Dropdown>
      </div>
    </FatForm.Item>
  );
};

export default DocumentPathInput;
