import React from "react";
import styles from "./CustomMcpServer.less";
import { useCallback, useEffect, useMemo, useState } from "react";
import classnames from "classnames";
import {
  AutoComplete,
  Button,
  Input,
  Modal,
  Select,
  Spin,
  Typography,
  message,
} from "antd";
import { EditOutlined } from "@ant-design/icons";
import { FatForm, Icon, IconButton, Tip } from "components";
import { IconType } from "enums";
import { useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import { basic, time } from "utils";
import { McpServerArgsList, type McpServerArgItem } from "./components";
import McpServerActiveSwitch from "./components/McpServerActiveSwitch/McpServerActiveSwitch";
import ExportDirField from "../ExportDirField/ExportDirField";

interface McpServerDetail {
  id?: string;
  name?: string;
  description?: string | null;
  githubUrl?: string | null;
  command?: string;
  transportType?: string;
  transportTyp?: string;
  args?: string[] | string | null;
  createTime?: string | null;
  lastUpdatedTime?: string | null;
}

interface McpServerSnapshot {
  name: string;
  description: string;
  githubUrl: string;
  command: string;
  transportType: string;
  args: string[];
}

const COMMAND_OPTIONS = ["npx", "uv"];
const TRANSPORT_OPTIONS = ["stdio", "sse", "streamable_http", "websocket"];

const parseArgs = (raw: McpServerDetail["args"]): string[] => {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => String(item ?? ""))
      .filter((item) => item.trim() !== "");
  }
  const rawText = String(raw ?? "").trim();
  if (!rawText) return [];
  try {
    const parsed = JSON.parse(rawText) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => String(item ?? ""))
        .filter((item) => item.trim() !== "");
    }
  } catch (_e) {}
  return [rawText];
};

const toArgItems = (args: string[]): McpServerArgItem[] => {
  if (args.length === 0) {
    return [{ id: basic.uuid(), value: "" }];
  }
  return args.map((value) => ({ id: basic.uuid(), value }));
};

const normalizeArgValues = (items: McpServerArgItem[]): string[] => {
  return items
    .map((item) => String(item.value || "").trim())
    .filter((item) => item !== "");
};

const GITHUB_URL_PATTERN = /^https?:\/\/.+/;

const CustomMcpServer: React.FC = () => {
  const [form] = FatForm.useForm();
  const [githubForm] = FatForm.useForm();
  const i18n = useI18n();
  const activeCatalogKey = useAppSelector(
    (state) => state.extension.activeCatalogKey,
  );

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [command, setCommand] = useState("uv");
  const [transportType, setTransportType] = useState("stdio");
  const [createTime, setCreateTime] = useState("");
  const [lastUpdatedTime, setLastUpdatedTime] = useState("");
  const [argItems, setArgItems] = useState<McpServerArgItem[]>([
    { id: basic.uuid(), value: "" },
  ]);
  const [snapshot, setSnapshot] = useState<McpServerSnapshot>({
    name: "",
    description: "",
    githubUrl: "",
    command: "uv",
    transportType: "stdio",
    args: [],
  });
  const [building, setBuilding] = useState(false);

  const serverId = useMemo(() => {
    const key = String(activeCatalogKey || "");
    const prefix = "customMcpServers.";
    if (!key.startsWith(prefix)) return "";
    return key.slice(prefix.length);
  }, [activeCatalogKey]);

  const handleBuild = useCallback(async () => {
    if (!serverId || building) return;
    setBuilding(true);
    try {
      const resp = await $.post<{ success: boolean; active: boolean }>(
        "app/extension/buildMcpServer",
        { serverId },
      );
      if (!resp.isOk) {
        message.error(resp.message || "构建失败");
        return;
      }
      message.success("构建成功");
      window.dispatchEvent(
        new CustomEvent("mcp-server-built", { detail: { serverId } }),
      );
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "构建失败";
      message.error(errorMessage);
    } finally {
      setBuilding(false);
    }
  }, [building, serverId]);

  const loadServer = useCallback(async () => {
    if (!serverId) return;
    setLoading(true);
    try {
      const detailResp = await $.get<McpServerDetail>(
        `app/extension/getMcpServer/${serverId}`,
      );
      let detail = detailResp.data;
      if (!detailResp.isOk) {
        const listResp = await $.get<McpServerDetail[]>(
          "app/extension/listMcpServers",
        );
        if (!listResp.isOk) {
          message.error(listResp.message || "error");
          return;
        }
        const list = Array.isArray(listResp.data) ? listResp.data : [];
        detail = list.find((item) => String(item.id || "") === serverId);
      }
      if (!detail) {
        setName("");
        setDescription("");
        setGithubUrl("");
        setCommand("uv");
        setTransportType("stdio");
        setCreateTime("");
        setLastUpdatedTime("");
        setArgItems(toArgItems([]));
        setSnapshot({
          name: "",
          description: "",
          githubUrl: "",
          command: "uv",
          transportType: "stdio",
          args: [],
        });
        githubForm.setFieldsValue({ githubUrl: "" });
        return;
      }
      const nextName = String(detail.name || "").trim();
      const nextDescription = String(detail.description || "").trim();
      const nextGithubUrl = String(detail.githubUrl || "").trim();
      const nextCommand = String(detail.command || "").trim() || "uv";
      const transportRaw = String(
        detail.transportType || detail.transportTyp || "",
      ).trim();
      const nextTransportType =
        TRANSPORT_OPTIONS.includes(transportRaw) && transportRaw
          ? transportRaw
          : "stdio";
      const nextArgs = parseArgs(detail.args);
      const nextCreateTime = String(detail.createTime || "").trim();
      const nextLastUpdatedTime = String(detail.lastUpdatedTime || "").trim();
      setName(nextName);
      setDescription(nextDescription);
      setGithubUrl(nextGithubUrl);
      setCommand(nextCommand);
      setTransportType(nextTransportType);
      setCreateTime(nextCreateTime);
      setLastUpdatedTime(nextLastUpdatedTime);
      setArgItems(toArgItems(nextArgs));
      setSnapshot({
        name: nextName,
        description: nextDescription,
        githubUrl: nextGithubUrl,
        command: nextCommand,
        transportType: nextTransportType,
        args: nextArgs,
      });
      githubForm.setFieldsValue({ githubUrl: nextGithubUrl });
      setEditModalOpen(false);
      form.resetFields();
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [form, githubForm, serverId]);

  const handleSave = useCallback(async () => {
    if (!serverId || saving) return;
    const nextName = String(name || "").trim();
    if (!nextName) {
      message.error(
        i18n.text("extensions.catalog.customMcpServers.field.name.required"),
      );
      return;
    }
    if (!/^[A-Za-z]+$/.test(nextName)) {
      message.error(
        i18n.text("extensions.catalog.customMcpServers.field.name.englishOnly"),
      );
      return;
    }
    const nextDescription = String(description || "").trim();
    const nextGithubUrl = String(githubUrl || "").trim();
    try {
      await githubForm.validateFields(["githubUrl"]);
    } catch (_e) {
      return;
    }
    const nextCommand = String(command || "").trim();
    if (!nextCommand) {
      message.error(
        i18n.text("extensions.catalog.customMcpServers.field.command.required"),
      );
      return;
    }
    const args = normalizeArgValues(argItems);
    setSaving(true);
    try {
      const resp = await $.post<McpServerDetail>(
        "app/extension/updateMcpServer",
        {
          id: serverId,
          name: nextName,
          description: nextDescription,
          githubUrl: nextGithubUrl,
          command: nextCommand,
          transportType,
          args,
        },
      );
      if (!resp.isOk) {
        message.error(resp.message || "error");
        return;
      }
      message.success(i18n.text("common.save.success"));
      const savedName = String(resp.data?.name || nextName).trim();
      const savedDescription = String(resp.data?.description || "").trim();
      const savedGithubUrl = String(
        resp.data?.githubUrl || nextGithubUrl,
      ).trim();
      const savedCommand =
        String(resp.data?.command || nextCommand).trim() || "uv";
      const savedTransport = String(
        resp.data?.transportType || resp.data?.transportTyp || transportType,
      );
      const savedArgs = parseArgs(resp.data?.args);
      const savedCreateTime = String(
        resp.data?.createTime || createTime,
      ).trim();
      const savedLastUpdatedTime = String(
        resp.data?.lastUpdatedTime || lastUpdatedTime,
      ).trim();
      const normalizedTransport = TRANSPORT_OPTIONS.includes(savedTransport)
        ? savedTransport
        : "stdio";
      setName(savedName);
      setDescription(savedDescription);
      setGithubUrl(savedGithubUrl);
      setCommand(savedCommand);
      setTransportType(normalizedTransport);
      setCreateTime(savedCreateTime);
      setLastUpdatedTime(savedLastUpdatedTime);
      setArgItems(toArgItems(savedArgs));
      setSnapshot({
        name: savedName,
        description: savedDescription,
        githubUrl: savedGithubUrl,
        command: savedCommand,
        transportType: normalizedTransport,
        args: savedArgs,
      });
      setEditModalOpen(false);
      form.resetFields();
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }, [
    argItems,
    command,
    createTime,
    description,
    form,
    githubForm,
    githubUrl,
    i18n,
    lastUpdatedTime,
    name,
    saving,
    serverId,
    transportType,
  ]);

  const hasChanged = useMemo(() => {
    const currentName = String(name || "").trim();
    const currentDescription = String(description || "").trim();
    const currentGithubUrl = String(githubUrl || "").trim();
    const currentCommand = String(command || "").trim();
    const currentArgs = normalizeArgValues(argItems);
    if (currentName !== snapshot.name) return true;
    if (currentDescription !== snapshot.description) return true;
    if (currentGithubUrl !== snapshot.githubUrl) return true;
    if (currentCommand !== snapshot.command) return true;
    if (transportType !== snapshot.transportType) return true;
    if (currentArgs.length !== snapshot.args.length) return true;
    return currentArgs.some((arg, index) => arg !== snapshot.args[index]);
  }, [
    argItems,
    command,
    description,
    githubUrl,
    name,
    snapshot,
    transportType,
  ]);

  const handleMetaSubmit = useCallback(
    (values: { name?: string; description?: string }) => {
      const nextName = String(values.name || "").trim();
      const nextDescription = String(values.description || "").trim();
      setName(nextName);
      setDescription(nextDescription);
      setEditModalOpen(false);
      form.resetFields();
    },
    [form],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isSaveKey =
        (event.ctrlKey || event.metaKey) &&
        String(event.key || "").toLowerCase() === "s";
      if (!isSaveKey) return;
      event.preventDefault();
      if (editModalOpen) {
        form.submit();
        return;
      }
      if (!hasChanged || saving) return;
      void handleSave();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [editModalOpen, form, handleSave, hasChanged, saving]);

  useEffect(() => {
    if (!serverId) return;
    void loadServer();
  }, [loadServer, serverId]);

  if (!serverId) return null;

  return (
    <div className={classnames(styles.container)}>
      <Spin spinning={loading || saving}>
        <div className={styles.header}>
          <div className={styles.headerTop}>
            <div className={styles.titleWrap}>
              <Typography.Title level={4} style={{ margin: 0 }}>
                {name ||
                  i18n.text("extensions.catalog.customMcpServers.untitled")}
              </Typography.Title>
              <IconButton
                type="icon"
                size={24}
                onClick={() => {
                  form.setFieldsValue({
                    name,
                    description,
                  });
                  setEditModalOpen(true);
                }}
              >
                <EditOutlined />
              </IconButton>
            </div>
            <div className={styles.headerActions}>
              <McpServerActiveSwitch serverId={serverId} />
              <Tip placement={"bottom"} hideArrow text={"构建MCP Server"}>
                <Icon
                  onClick={handleBuild}
                  size={16}
                  button
                  type={IconType.TOOLS}
                  className={building ? "animate-spin" : ""}
                />
              </Tip>
              <Button
                type="primary"
                onClick={handleSave}
                disabled={!hasChanged}
              >
                {i18n.text("common.save")}
              </Button>
            </div>
          </div>
          <Typography.Paragraph className={styles.description}>
            {description || "-"}
          </Typography.Paragraph>
          <ExportDirField
            variant="bar"
            extensionType="mcpServer"
            extensionId={serverId}
          />
        </div>
        <div className={styles.formRow}>
          <div className={styles.label}>
            {i18n.text("extensions.catalog.customMcpServers.field.githubUrl")}
          </div>
          <FatForm form={githubForm} className={styles.fieldForm}>
            <FatForm.Item
              className={styles.fieldFormItem}
              name={"githubUrl"}
              validateFirst
              rules={[
                {
                  required: true,
                  message: i18n.text(
                    "extensions.catalog.customMcpServers.field.githubUrl.required",
                  ),
                },
                {
                  pattern: GITHUB_URL_PATTERN,
                  message: i18n.text(
                    "extensions.catalog.customMcpServers.field.githubUrl.invalid",
                  ),
                },
              ]}
            >
              <Input
                className={styles.field}
                value={githubUrl}
                onChange={(event) => {
                  const value = event.target.value;
                  setGithubUrl(value);
                  githubForm.setFieldsValue({ githubUrl: value });
                }}
                onBlur={() => {
                  void githubForm.validateFields(["githubUrl"]);
                }}
                placeholder={i18n.text(
                  "extensions.catalog.customMcpServers.field.githubUrl.placeholder",
                )}
              />
            </FatForm.Item>
          </FatForm>
        </div>
        <div className={styles.formRow}>
          <div className={styles.label}>
            {i18n.text("extensions.catalog.customMcpServers.field.command")}
          </div>
          <AutoComplete
            className={styles.field}
            options={COMMAND_OPTIONS.map((value) => ({ value }))}
            value={command}
            onChange={setCommand}
            filterOption={(inputValue, option) =>
              String(option?.value || "")
                .toLowerCase()
                .includes(String(inputValue || "").toLowerCase())
            }
          />
        </div>
        <div className={styles.formRow}>
          <div className={styles.label}>
            {i18n.text(
              "extensions.catalog.customMcpServers.field.transportType",
            )}
          </div>
          <Select
            className={styles.field}
            value={transportType}
            onChange={setTransportType}
            options={TRANSPORT_OPTIONS.map((value) => ({
              value,
              label: value,
            }))}
          />
        </div>
        <div className={styles.formRowTop}>
          <div className={styles.label}>
            {i18n.text("extensions.catalog.customMcpServers.field.args")}
          </div>
          <div className={styles.field}>
            <McpServerArgsList items={argItems} onChange={setArgItems} />
          </div>
        </div>
        <div className={styles.metaFooter}>
          <Typography.Text className={styles.metaItem}>
            {i18n.text("extensions.catalog.customMcpServers.field.createTime")}
            ：{time.format(createTime)}
          </Typography.Text>
          <Typography.Text className={styles.metaItem}>
            {i18n.text(
              "extensions.catalog.customMcpServers.field.lastUpdatedTime",
            )}
            ：{time.format(lastUpdatedTime)}
          </Typography.Text>
        </div>
        <Modal
          title={i18n.text("common.edit")}
          open={editModalOpen}
          onOk={() => form.submit()}
          onCancel={() => {
            setEditModalOpen(false);
            form.resetFields();
          }}
          okText={i18n.text("common.save")}
          cancelText={i18n.text("common.cancel")}
        >
          <FatForm form={form} onFinish={handleMetaSubmit}>
            <FatForm.Item
              label={i18n.text(
                "extensions.catalog.customMcpServers.field.name",
              )}
              name={"name"}
              required
              validateFirst
              rules={[
                {
                  required: true,
                  message: i18n.text(
                    "extensions.catalog.customMcpServers.field.name.required",
                  ),
                },
                {
                  pattern: /^[A-Za-z]+$/,
                  message: i18n.text(
                    "extensions.catalog.customMcpServers.field.name.englishOnly",
                  ),
                },
              ]}
            >
              <Input
                maxLength={64}
                placeholder={i18n.text(
                  "extensions.catalog.customMcpServers.field.name.placeholder",
                )}
                onChange={(e) => {
                  const onlyEnglish = String(e.target.value || "").replace(
                    /[^A-Za-z]/g,
                    "",
                  );
                  form.setFieldsValue({ name: onlyEnglish });
                }}
              />
            </FatForm.Item>
            <FatForm.Item
              label={i18n.text(
                "extensions.catalog.customMcpServers.field.description",
              )}
              name={"description"}
            >
              <Input.TextArea
                placeholder={i18n.text(
                  "extensions.catalog.customMcpServers.field.description.placeholder",
                )}
                autoSize={{ minRows: 3, maxRows: 6 }}
              />
            </FatForm.Item>
          </FatForm>
        </Modal>
      </Spin>
    </div>
  );
};

export default CustomMcpServer;
