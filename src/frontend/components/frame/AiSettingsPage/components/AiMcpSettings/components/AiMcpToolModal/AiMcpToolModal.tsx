import React, { useEffect, useMemo, useState } from "react";
import {
  Button,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Switch,
  Typography,
} from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { basic } from "utils";
import requests from "@/utils/requests";
import type { McpToolItem } from "reducers/settings/aiSlice";
import Editor from "@monaco-editor/react";

interface AiMcpToolModalProps {
  open: boolean;
  item: McpToolItem | null;
  onCancel: () => void;
  onSubmit: (item: McpToolItem) => void;
}

type ToolType = "flow" | "requestUrl" | "pyFunc" | string;

interface FlowMeta {
  id: string;
  name?: string;
  description?: string;
}

interface FlowNodeLike {
  id: string;
  type: string;
  inParams?: LogicFlow.InParams;
}

interface FlowLike {
  id: string;
  nodes?: FlowNodeLike[];
}

const ensureOk = <T,>(resp: Resp<T>) => {
  if (!resp.isOk) throw new Error(resp.message || "Request failed");
  return resp.data;
};

const METHOD_OPTIONS = [
  { label: "GET", value: "get" },
  { label: "POST", value: "post" },
  { label: "PUT", value: "put" },
  { label: "DELETE", value: "delete" },
  { label: "PATCH", value: "patch" },
  { label: "HEAD", value: "head" },
];

const DATA_TYPE_OPTIONS = [
  { label: "string", value: "string" },
  { label: "number", value: "number" },
  { label: "boolean", value: "boolean" },
  { label: "object", value: "object" },
  { label: "arrString", value: "arrString" },
];

const DEFAULT_PY_FUNC_ENTRY = "main";
const DEFAULT_PY_FUNC_CODE = `def main(params: dict):
    return {"echo": params}
`;

const AiMcpToolModal = (props: AiMcpToolModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;

  const [toolType, setToolType] = useState<ToolType>("flow");
  const [flowOptions, setFlowOptions] = useState<
    Array<{ label: string; value: string }>
  >([]);
  const [inParams, setInParams] = useState<LogicFlow.InParams>([]);

  const title = isEdit
    ? i18n.text("ai.settings.edit.mcp")
    : i18n.text("ai.settings.add.mcp");

  const flowId = Form.useWatch(["conf", "flowId"], form) as string | undefined;
  const url = Form.useWatch(["conf", "url"], form) as string | undefined;

  const typeOptions = useMemo(
    () => [
      { label: i18n.text("ai.mcp.type.flow"), value: "flow" },
      { label: i18n.text("ai.mcp.type.requestUrl"), value: "requestUrl" },
      { label: i18n.text("ai.mcp.type.pyFunc"), value: "pyFunc" },
    ],
    [i18n.locale],
  );

  useEffect(() => {
    if (!open) return;

    const tool = item || null;
    const nextType = (tool?.type as ToolType) || "flow";
    setToolType(nextType);

    const conf = (
      tool?.conf && typeof tool.conf === "object" ? tool.conf : {}
    ) as Record<string, unknown>;
    const confInParams = conf.inParams as LogicFlow.InParams | undefined;

    form.setFieldsValue({
      id: tool?.id,
      name: tool?.name || "",
      description: (tool as { description?: string } | null)?.description || "",
      type: nextType,
      enable: tool?.enable !== false,
      conf: {
        flowId: typeof conf.flowId === "string" ? conf.flowId : undefined,
        url: typeof conf.url === "string" ? conf.url : undefined,
        method: typeof conf.method === "string" ? conf.method : "get",
        entry:
          typeof conf.entry === "string" && conf.entry.trim()
            ? conf.entry
            : DEFAULT_PY_FUNC_ENTRY,
        code: typeof conf.code === "string" ? conf.code : DEFAULT_PY_FUNC_CODE,
      },
    });

    setInParams(Array.isArray(confInParams) ? confInParams : []);
  }, [form, item, open]);

  useEffect(() => {
    if (!open) return;
    if (toolType !== "flow") return;
    let cancelled = false;
    (async () => {
      const resp = await requests.post<FlowMeta[]>("/app/flow/getFlows", {});
      const flows = ensureOk(resp) || [];
      if (cancelled) return;
      setFlowOptions(
        flows.map((f) => ({
          label: f.name || f.description || f.id,
          value: f.id,
        })),
      );
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, toolType]);

  useEffect(() => {
    if (!open) return;
    if (toolType !== "flow") return;
    if (!flowId) return;
    if (inParams.length > 0) return;

    let cancelled = false;
    (async () => {
      const resp = await requests.post<FlowLike>("/app/flow/getFlowById", {
        flowId,
      });
      const flow = ensureOk(resp);
      if (cancelled) return;
      const nodes = flow?.nodes || [];
      const startNode = nodes.find(
        (n) => (n.type || "").toLowerCase() === "start",
      );
      const params = (startNode?.inParams || []) as LogicFlow.InParams;
      setInParams(params);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [flowId, inParams.length, open, toolType]);

  const updateParam = (paramId: string, patch: Partial<LogicFlow.InParam>) => {
    setInParams((prev) =>
      prev.map((p) =>
        p.id === paramId ? ({ ...p, ...patch } as LogicFlow.InParam) : p,
      ),
    );
  };

  const deleteParam = (paramId: string) => {
    setInParams((prev) => prev.filter((p) => p.id !== paramId));
  };

  const addParam = () => {
    const pid = basic.uuid();
    const p: LogicFlow.InParam = {
      id: pid,
      name: "",
      dataType: "string",
      value: "",
    };
    setInParams((prev) => prev.concat(p));
  };

  const inParamsEditor = (
    <Space orientation="vertical" style={{ width: "100%" }} size={8}>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Typography.Text type="secondary">
          {i18n.text("ai.mcp.hint.inParams")}
        </Typography.Text>
        <Button size="small" icon={<PlusOutlined />} onClick={addParam}>
          {i18n.text("ai.mcp.action.addParam")}
        </Button>
      </Space>
      <Space orientation="vertical" style={{ width: "100%" }} size={6}>
        {inParams.map((p) => (
          <Space key={p.id} style={{ width: "100%" }} size={8}>
            <Input
              value={p.name || ""}
              placeholder={i18n.text("ai.mcp.param.name.placeholder")}
              onChange={(e) => updateParam(p.id, { name: e.target.value })}
            />
            <Select
              style={{ width: 140 }}
              value={p.dataType || "string"}
              options={DATA_TYPE_OPTIONS}
              onChange={(v) => updateParam(p.id, { dataType: v, value: "" })}
            />
            <Input
              value={(p.value as string) || ""}
              placeholder={i18n.text("ai.mcp.param.value.placeholder")}
              onChange={(e) => updateParam(p.id, { value: e.target.value })}
            />
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => deleteParam(p.id)}
            />
          </Space>
        ))}
        {inParams.length === 0 ? (
          <Typography.Text type="secondary">
            {i18n.text("common.data.empty")}
          </Typography.Text>
        ) : null}
      </Space>
    </Space>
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
        const payloadType = values.type as ToolType;
        const enable = !!values.enable;

        const base: McpToolItem = {
          id: isEdit ? (values.id as string) : "new",
          name: values.name as string,
          description: values.description as string,
          type: payloadType,
          enable,
        };

        if (payloadType === "flow") {
          const conf = values.conf as { flowId?: string };
          base.conf = { flowId: conf.flowId, inParams: inParams };
        } else if (payloadType === "requestUrl") {
          const conf = values.conf as { url?: string; method?: string };
          base.conf = {
            url: conf.url,
            method: conf.method || "get",
            inParams: inParams,
          };
        } else if (payloadType === "pyFunc") {
          const conf = values.conf as { entry?: string; code?: string };
          base.conf = {
            entry: (conf.entry || DEFAULT_PY_FUNC_ENTRY).trim(),
            code: conf.code || "",
            inParams: inParams,
          };
        } else {
          base.conf = values.conf as Record<string, unknown>;
        }
        onSubmit(base);
      }}
      destroyOnHidden={true}
      mask={{ closable: false }}
      width={760}
    >
      <Form
        form={form}
        layout="vertical"
        onValuesChange={(changed) => {
          if (!open) return;
          if (Object.prototype.hasOwnProperty.call(changed, "type")) {
            const next = (changed.type as ToolType) || "flow";
            setToolType(next);
            setInParams([]);
            if (next === "flow") {
              form.setFieldsValue({ conf: { url: undefined, method: "get" } });
            } else if (next === "requestUrl") {
              form.setFieldsValue({
                conf: { flowId: undefined, method: "get" },
              });
            } else if (next === "pyFunc") {
              const existingEntry = form.getFieldValue(["conf", "entry"]) as
                | string
                | undefined;
              const existingCode = form.getFieldValue(["conf", "code"]) as
                | string
                | undefined;
              form.setFieldsValue({
                conf: {
                  flowId: undefined,
                  url: undefined,
                  method: "get",
                  entry:
                    typeof existingEntry === "string" && existingEntry.trim()
                      ? existingEntry
                      : DEFAULT_PY_FUNC_ENTRY,
                  code:
                    typeof existingCode === "string" && existingCode.trim()
                      ? existingCode
                      : DEFAULT_PY_FUNC_CODE,
                },
              });
            }
          }
        }}
      >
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
          label={i18n.text("ai.mcp.field.description")}
        >
          <Input.TextArea
            autoSize={{ minRows: 2, maxRows: 4 }}
            placeholder={i18n.text("ai.mcp.field.description.placeholder")}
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
          <Select options={typeOptions} />
        </Form.Item>

        <Form.Item
          name="enable"
          label={i18n.text("ai.mcp.field.enable")}
          valuePropName="checked"
        >
          <Switch
            checkedChildren={i18n.text("common.bool.open")}
            unCheckedChildren={i18n.text("common.bool.close")}
          />
        </Form.Item>

        {toolType === "flow" ? (
          <Form.Item
            name={["conf", "flowId"]}
            label={i18n.text("ai.mcp.field.flowId")}
            rules={[
              {
                required: true,
                message: i18n.text("ai.mcp.field.flowId.required"),
              },
            ]}
          >
            <Select
              showSearch={true}
              optionFilterProp="label"
              options={flowOptions}
              placeholder={i18n.text("ai.mcp.field.flowId.placeholder")}
            />
          </Form.Item>
        ) : null}

        {toolType === "requestUrl" ? (
          <>
            <Space size={16} style={{ width: "100%" }} align="start">
              <Form.Item
                name={["conf", "method"]}
                label={i18n.text("ai.mcp.field.method")}
                style={{ width: 200 }}
              >
                <Select options={METHOD_OPTIONS} />
              </Form.Item>
              <Form.Item
                name={["conf", "url"]}
                label={i18n.text("ai.mcp.field.url")}
                rules={[
                  {
                    required: true,
                    message: i18n.text("ai.mcp.field.url.required"),
                  },
                ]}
                style={{ flex: 1 }}
              >
                <Input
                  placeholder={i18n.text("ai.mcp.field.url.placeholder")}
                  allowClear={true}
                />
              </Form.Item>
            </Space>
            {url ? null : (
              <Typography.Text type="secondary">
                {i18n.text("ai.mcp.hint.url")}
              </Typography.Text>
            )}
          </>
        ) : null}

        {toolType === "pyFunc" ? (
          <>
            <Form.Item
              name={["conf", "entry"]}
              label={i18n.text("ai.mcp.field.pyEntry")}
              rules={[
                {
                  required: true,
                  message: i18n.text("ai.mcp.field.pyEntry.required"),
                },
              ]}
            >
              <Input
                placeholder={i18n.text("ai.mcp.field.pyEntry.placeholder")}
                allowClear={true}
              />
            </Form.Item>

            <Form.Item
              name={["conf", "code"]}
              label={i18n.text("ai.mcp.field.pyCode")}
              rules={[
                {
                  required: true,
                  message: i18n.text("ai.mcp.field.pyCode.required"),
                },
              ]}
              trigger="onChange"
              getValueFromEvent={(value: string | undefined) => value || ""}
            >
              <Editor
                language="python"
                theme="vs-dark"
                height="260px"
                options={{
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  fontSize: 13,
                }}
              />
            </Form.Item>

            <Form.Item label={i18n.text("ai.mcp.field.inParams")}>
              {inParamsEditor}
            </Form.Item>
          </>
        ) : null}

        {toolType === "flow" || toolType === "requestUrl" ? (
          <Form.Item label={i18n.text("ai.mcp.field.inParams")}>
            {inParamsEditor}
          </Form.Item>
        ) : null}
      </Form>
    </Modal>
  );
};

export default AiMcpToolModal;
