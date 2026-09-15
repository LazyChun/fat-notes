import React from "react";
import { Input, InputNumber, ColorPicker, Radio, Switch, Slider } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FlowCollapse } from "../base";
import styles from "./AnnotationNodeEdit.less";

interface AnnotationNodeEditProps {}

const AnnotationNodeEdit: React.FC<AnnotationNodeEditProps> = () => {
  const { node, onUpdateNode } = useFlowNode<LogicFlow.AnnotationNode>();
  const i18n = useI18n();
  const tNode = node;

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onUpdateNode({ ...tNode, text: e.target.value });
  };

  const handleFontSizeChange = (value: number | null) => {
    onUpdateNode({ ...tNode, fontSize: value ?? undefined });
  };

  const handleFontColorChange = (color: string) => {
    onUpdateNode({ ...tNode, fontColor: color });
  };

  const handleBoldChange = (checked: boolean) => {
    onUpdateNode({ ...tNode, bold: checked });
  };

  const handleItalicChange = (checked: boolean) => {
    onUpdateNode({ ...tNode, italic: checked });
  };

  const handleHAlignChange = (val: string) => {
    onUpdateNode({ ...tNode, hAlign: val as "left" | "center" | "right" });
  };

  const handleVAlignChange = (val: string) => {
    onUpdateNode({ ...tNode, vAlign: val as "top" | "middle" | "bottom" });
  };

  const handleHideTitleChange = (checked: boolean) => {
    onUpdateNode({ ...tNode, hideTitle: checked });
  };

  const handleBgColorChange = (color: string) => {
    onUpdateNode({ ...tNode, bgColor: color });
  };

  const handleBgOpacityChange = (value: number | null) => {
    onUpdateNode({
      ...tNode,
      bgOpacity: value ?? 100,
    } as LogicFlow.AnnotationNode);
  };

  return (
    <div className={styles.container}>
      <FlowCollapse
        title={i18n.text("block.flow.node.annotation.content")}
        defaultExpand
      >
        <Input.TextArea
          value={tNode?.text || ""}
          onChange={handleTextChange}
          placeholder={i18n.text(
            "block.flow.node.annotation.content.placeholder",
          )}
          autoSize={{ minRows: 3, maxRows: 10 }}
        />
      </FlowCollapse>
      <FlowCollapse
        title={i18n.text("block.flow.node.annotation.style")}
        defaultExpand
      >
        <div className={styles.styleRow}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.annotation.fontSize")}
          </span>
          <InputNumber
            size="small"
            min={8}
            max={72}
            value={tNode?.fontSize}
            onChange={handleFontSizeChange}
          />
        </div>
        <div className={styles.styleRow}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.annotation.fontColor")}
          </span>
          <ColorPicker
            size="small"
            value={tNode?.fontColor || "#6b6b6b"}
            onChange={(c) => handleFontColorChange(c.toHexString())}
          />
        </div>
        <div className={styles.styleRow}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.annotation.bold")}
          </span>
          <Switch
            size="small"
            checked={!!tNode?.bold}
            onChange={handleBoldChange}
          />
        </div>
        <div className={styles.styleRow}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.annotation.italic")}
          </span>
          <Switch
            size="small"
            checked={!!tNode?.italic}
            onChange={handleItalicChange}
          />
        </div>
        <div className={styles.styleRow}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.common.hideTitle")}
          </span>
          <Switch
            size="small"
            checked={tNode?.hideTitle ?? true}
            onChange={handleHideTitleChange}
          />
        </div>
        <div className={styles.styleRow}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.frameStyle.bgColor")}
          </span>
          <ColorPicker
            size="small"
            value={tNode?.bgColor || "#FFFBE6"}
            onChange={(c) => handleBgColorChange(c.toHexString())}
          />
        </div>
        <div className={styles.styleRow}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.common.bgOpacity")}
          </span>
          <Slider
            style={{ width: 120 }}
            min={0}
            max={100}
            value={tNode?.bgOpacity ?? 100}
            onChange={handleBgOpacityChange}
          />
        </div>
        <div className={styles.styleRow}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.annotation.hAlign")}
          </span>
          <Radio.Group
            size="small"
            value={tNode?.hAlign || "left"}
            onChange={(e) => handleHAlignChange(e.target.value)}
          >
            <Radio.Button value="left">L</Radio.Button>
            <Radio.Button value="center">C</Radio.Button>
            <Radio.Button value="right">R</Radio.Button>
          </Radio.Group>
        </div>
        <div className={styles.styleRow}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.annotation.vAlign")}
          </span>
          <Radio.Group
            size="small"
            value={tNode?.vAlign || "top"}
            onChange={(e) => handleVAlignChange(e.target.value)}
          >
            <Radio.Button value="top">T</Radio.Button>
            <Radio.Button value="middle">M</Radio.Button>
            <Radio.Button value="bottom">B</Radio.Button>
          </Radio.Group>
        </div>
      </FlowCollapse>
    </div>
  );
};

export default AnnotationNodeEdit;
