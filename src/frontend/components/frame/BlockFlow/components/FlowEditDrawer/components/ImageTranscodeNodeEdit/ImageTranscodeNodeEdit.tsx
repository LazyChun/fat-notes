import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "./ImageTranscodeNodeEdit.less";
import {
  ActionsAfterDone,
  BlockLine,
  ErrorHandle,
  FlowCollapse,
  VarsInputs,
  VarsOutputs,
} from "../base";
import { useFlowNode, useI18n } from "hooks";
import { EasyVarInput, FatForm, Tip } from "components";
import {
  AutoComplete,
  Button,
  Col,
  Input,
  Row,
  Select,
  Space,
  Switch,
  Tooltip,
} from "antd";
import { FolderOpenOutlined, InfoCircleOutlined } from "@ant-design/icons";
import requests from "@/utils/requests";

const ImageTranscodeNodeEdit = () => {
  const i18n = useI18n();
  const { preNodes, node, onUpdateNode, vars } =
    useFlowNode<LogicFlow.ImageTranscodeNode>();

  const handleSelectFile = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFile/${winUid}`);
      if (result.isOk && result.data?.path) {
        onUpdateNode({ id: node.id, imagePath: result.data.path });
      }
    } catch (error) {}
  };

  const handleSelectFolder = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFolder/${winUid}`);
      if (result.isOk && result.data?.path) {
        onUpdateNode({ id: node.id, outputImagePath: result.data.path });
      }
    } catch (error) {}
  };

  const fetchedRef = useRef(false);
  const [formats, setFormats] = useState<string[]>([]);
  const [search, setSearch] = useState<string>("");

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    (async () => {
      const resp = await requests.get<string[]>("/app/flow/ffmpegImageFormats");
      if (resp?.isOk && Array.isArray(resp.data)) {
        setFormats(resp.data.filter((x) => typeof x === "string" && x.trim()));
      }
    })().catch(() => {});
  }, []);

  const outputFormatOptions = useMemo(() => {
    const base = ["jpg", "png", "webp", "bmp", "tiff"];
    const all = formats.length > 0 ? formats : base;
    const normalized = all
      .map((f) => String(f).trim().toLowerCase())
      .filter((f) => !!f);
    const unique = Array.from(new Set(normalized));
    const s = search.trim().toLowerCase();
    if (s && !unique.includes(s)) unique.unshift(s);
    return unique.map((f) => ({ label: f.toUpperCase(), value: f }));
  }, [formats, search]);

  const qualityOptions = useMemo(() => {
    const fmt = (node.outputImageFormat || "jpg").trim().toLowerCase() || "jpg";
    if (fmt === "png") {
      return [{ value: "" }, { value: "0" }, { value: "3" }, { value: "6" }, { value: "9" }];
    }
    return [
      { value: "" },
      { value: "60" },
      { value: "70" },
      { value: "80" },
      { value: "90" },
      { value: "100" },
    ];
  }, [node.outputImageFormat]);

  const handleQualityChange = (val: string) => {
    const raw = (val || "").trim();
    if (raw === "") {
      onUpdateNode({ id: node.id, qualityOrCompression: undefined });
      return;
    }
    const num = parseInt(raw, 10);
    if (isNaN(num)) return;
    const fmt = (node.outputImageFormat || "jpg").trim().toLowerCase() || "jpg";
    if (fmt === "png") {
      const fixed = Math.max(0, Math.min(9, num));
      onUpdateNode({ id: node.id, qualityOrCompression: fixed });
      return;
    }
    const fixed = Math.max(0, Math.min(100, num));
    onUpdateNode({ id: node.id, qualityOrCompression: fixed });
  };

  const handleWidthChange = (val: string) => {
    const raw = (val || "").trim();
    if (raw === "") {
      onUpdateNode({ id: node.id, width: undefined });
      return;
    }
    const num = parseInt(raw, 10);
    if (!isNaN(num) && num > 0) {
      onUpdateNode({ id: node.id, width: num });
    }
  };

  const handleHeightChange = (val: string) => {
    const raw = (val || "").trim();
    if (raw === "") {
      onUpdateNode({ id: node.id, height: undefined });
      return;
    }
    const num = parseInt(raw, 10);
    if (!isNaN(num) && num > 0) {
      onUpdateNode({ id: node.id, height: num });
    }
  };

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={node} />
      <BlockLine />
      <FlowCollapse
        defaultExpand={true}
        title={i18n.text("block.flow.node.imageTranscode.config")}
      >
        <FatForm className={styles.form}>
          <FatForm.Item label={i18n.text("block.flow.node.imageTranscode.imagePath")}>
            <div className={styles.row}>
              <div className={styles.input}>
                <EasyVarInput
                  vars={vars}
                  size="small"
                  value={node.imagePath || ""}
                  onChange={(e) =>
                    onUpdateNode({ id: node.id, imagePath: e.target.value })
                  }
                  placeholder={i18n.text(
                    "block.flow.node.imageTranscode.imagePath.placeholder",
                  )}
                />
              </div>
              <Tooltip
                title={i18n.text(
                  "block.flow.node.imageTranscode.imagePath.select",
                )}
              >
                <Button
                  size="small"
                  icon={<FolderOpenOutlined />}
                  onClick={handleSelectFile}
                />
              </Tooltip>
            </div>
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.imageTranscode.outputImagePath")}
          >
            <div className={styles.row}>
              <div className={styles.input}>
                <EasyVarInput
                  vars={vars}
                  size="small"
                  value={node.outputImagePath || ""}
                  onChange={(e) =>
                    onUpdateNode({
                      id: node.id,
                      outputImagePath: e.target.value,
                    })
                  }
                  placeholder={i18n.text(
                    "block.flow.node.imageTranscode.outputImagePath.placeholder",
                  )}
                />
              </div>
              <Tooltip
                title={i18n.text(
                  "block.flow.node.imageTranscode.outputImagePath.selectFolder",
                )}
              >
                <Button
                  size="small"
                  icon={<FolderOpenOutlined />}
                  onClick={handleSelectFolder}
                />
              </Tooltip>
            </div>
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.imageTranscode.outputImageFormat")}
          >
            <Select
              className={styles.select}
              size="small"
              showSearch
              allowClear
              value={(node.outputImageFormat || "jpg").trim() || "jpg"}
              options={outputFormatOptions}
              onSearch={(v) => setSearch(String(v || ""))}
              onChange={(v) => {
                const next = String(v || "").trim();
                onUpdateNode({
                  id: node.id,
                  outputImageFormat: next || "jpg",
                });
              }}
            />
          </FatForm.Item>

          <Row justify="space-between" align="middle" style={{ marginTop: 8 }}>
            <Col>
              <Space>
                <span>
                  {i18n.text("block.flow.node.imageTranscode.qualityOrCompression")}
                </span>
                <Tip
                  title={i18n.text(
                    "block.flow.node.imageTranscode.qualityOrCompression.tip",
                  )}
                >
                  <InfoCircleOutlined />
                </Tip>
              </Space>
            </Col>
            <Col>
              <AutoComplete
                options={qualityOptions}
                size="small"
                value={
                  node.qualityOrCompression === undefined
                    ? ""
                    : String(node.qualityOrCompression)
                }
                onChange={handleQualityChange}
                style={{ width: 130 }}
              >
                <Input size="small" />
              </AutoComplete>
            </Col>
          </Row>

          <Row justify="space-between" align="middle" style={{ marginTop: 8 }}>
            <Col>
              <Space>
                <span>{i18n.text("block.flow.node.imageTranscode.width")}</span>
                <Tip
                  title={i18n.text("block.flow.node.imageTranscode.width.tip")}
                >
                  <InfoCircleOutlined />
                </Tip>
              </Space>
            </Col>
            <Col>
              <AutoComplete
                options={[{ value: "" }, { value: "256" }, { value: "512" }, { value: "1024" }]}
                size="small"
                value={node.width === undefined ? "" : String(node.width)}
                onChange={handleWidthChange}
                style={{ width: 130 }}
              >
                <Input size="small" />
              </AutoComplete>
            </Col>
          </Row>

          <Row justify="space-between" align="middle" style={{ marginTop: 8 }}>
            <Col>
              <Space>
                <span>{i18n.text("block.flow.node.imageTranscode.height")}</span>
                <Tip
                  title={i18n.text("block.flow.node.imageTranscode.height.tip")}
                >
                  <InfoCircleOutlined />
                </Tip>
              </Space>
            </Col>
            <Col>
              <AutoComplete
                options={[{ value: "" }, { value: "256" }, { value: "512" }, { value: "1024" }]}
                size="small"
                value={node.height === undefined ? "" : String(node.height)}
                onChange={handleHeightChange}
                style={{ width: 130 }}
              >
                <Input size="small" />
              </AutoComplete>
            </Col>
          </Row>

          <FatForm.Item
            label={i18n.text("block.flow.node.imageTranscode.resizeMode")}
          >
            <Select
              className={styles.select}
              size="small"
              value={node.resizeMode || "cover"}
              options={[
                {
                  label: i18n.text("block.flow.node.imageTranscode.resizeMode.cover"),
                  value: "cover",
                },
                {
                  label: i18n.text("block.flow.node.imageTranscode.resizeMode.contain"),
                  value: "contain",
                },
                {
                  label: i18n.text("block.flow.node.imageTranscode.resizeMode.scale"),
                  value: "scale",
                },
              ]}
              onChange={(v) =>
                onUpdateNode({
                  id: node.id,
                  resizeMode: (v as LogicFlow.ImageTranscodeNode["resizeMode"]) || "cover",
                })
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.imageTranscode.background")}
          >
            <Input
              size="small"
              value={node.background || ""}
              onChange={(e) =>
                onUpdateNode({ id: node.id, background: e.target.value })
              }
              placeholder={i18n.text(
                "block.flow.node.imageTranscode.background.placeholder",
              )}
              suffix={
                <Tip
                  title={i18n.text(
                    "block.flow.node.imageTranscode.background.tip",
                  )}
                >
                  <InfoCircleOutlined />
                </Tip>
              }
            />
          </FatForm.Item>

          <FatForm.Item
            label={i18n.text("block.flow.node.imageTranscode.colorMode")}
          >
            <Select
              className={styles.select}
              size="small"
              value={node.colorMode || "rgb"}
              options={[
                { label: "RGB", value: "rgb" },
                { label: "RGBA", value: "rgba" },
                {
                  label: i18n.text("block.flow.node.imageTranscode.colorMode.grayscale"),
                  value: "grayscale",
                },
              ]}
              onChange={(v) =>
                onUpdateNode({
                  id: node.id,
                  colorMode: (v as LogicFlow.ImageTranscodeNode["colorMode"]) || "rgb",
                })
              }
            />
          </FatForm.Item>

          <Row justify="space-between" align="middle" style={{ marginTop: 8 }}>
            <Col>
              <Space>
                <span>{i18n.text("block.flow.node.imageTranscode.optimize")}</span>
                <Tip
                  title={i18n.text("block.flow.node.imageTranscode.optimize.tip")}
                >
                  <InfoCircleOutlined />
                </Tip>
              </Space>
            </Col>
            <Col>
              <Switch
                size="small"
                checked={!!node.optimize}
                onChange={(checked) =>
                  onUpdateNode({ id: node.id, optimize: checked })
                }
              />
            </Col>
          </Row>
        </FatForm>
      </FlowCollapse>
      <BlockLine />
      <ActionsAfterDone />
      <BlockLine />
      <VarsOutputs
        defaultExpand={true}
        nodeInfo={node}
        editable={false}
        showFieldKey={false}
        createOutParamsByInParams={false}
        showErrorOutput={
          node.errorHandling && node.errorHandling?.exceptionHandling !== "break"
        }
      />
      <BlockLine />
      <ErrorHandle />
    </div>
  );
};

export default ImageTranscodeNodeEdit;

