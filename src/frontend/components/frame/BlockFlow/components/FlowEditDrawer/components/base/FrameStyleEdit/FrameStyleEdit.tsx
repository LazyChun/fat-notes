/**
 * 流程节点外观样式编辑（背景/阴影/内边距/圆角/边框）
 *
 * @author AgentCode
 * @date 2026-07-27
 */
import React from "react";
import { ColorPicker, Switch, InputNumber, Input } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { FlowCollapse } from "..";
import styles from "./FrameStyleEdit.less";

interface FrameStyleEditProps<T extends LogicFlow.Node> {
  // 是否显示背景图配置 (backdrop 显示，richText 不显示)
  showBgImage?: boolean;
  // 是否显示背景色配置
  showBgColor?: boolean;
}

const FrameStyleEdit = <T extends LogicFlow.Node>(
  props: FrameStyleEditProps<T>,
) => {
  const { showBgImage = false, showBgColor = true } = props;
  const { node, onUpdateNode } = useFlowNode<T>();
  const i18n = useI18n();
  const tNode = node as unknown as {
    bgColor?: string;
    bgImage?: string;
    showShadow?: boolean;
    shadow?: string;
    padding?: Block.FramePadding;
    border?: Block.FrameBorder[];
    radius?: Block.FrameBorderRadius;
  };

  // 更新背景色 - AgentCode
  const handleBgColorChange = (color: string) => {
    onUpdateNode({ ...node, bgColor: color } as T);
  };

  // 更新背景图 - AgentCode
  const handleBgImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateNode({ ...node, bgImage: e.target.value } as T);
  };

  // 切换阴影开关 - AgentCode
  const handleShadowToggle = (checked: boolean) => {
    onUpdateNode({ ...node, showShadow: checked } as T);
  };

  // 更新阴影值 - AgentCode
  const handleShadowChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateNode({ ...node, shadow: e.target.value } as T);
  };

  // 更新内边距某一侧 - AgentCode
  const handlePaddingChange = (
    key: "top" | "right" | "bottom" | "left",
    value: number | null,
  ) => {
    const padding = { ...(tNode?.padding || {}) };
    if (value === null || value === undefined) {
      delete padding[key];
    } else {
      padding[key] = value;
    }
    onUpdateNode({ ...node, padding } as T);
  };

  // 更新圆角某一角 - AgentCode
  const handleRadiusChange = (
    key: "topLeft" | "topRight" | "bottomLeft" | "bottomRight",
    value: number | null,
  ) => {
    const radius = { ...(tNode?.radius || {}) };
    if (value === null || value === undefined) {
      delete radius[key];
    } else {
      radius[key] = value;
    }
    onUpdateNode({ ...node, radius } as T);
  };

  // 更新统一边框宽度 - AgentCode
  const handleBorderWidthChange = (value: number | null) => {
    const borders = tNode?.border || [];
    const allBorder = borders.find((b) => b.position === "all");
    if (allBorder) {
      const newBorders = borders.map((b) =>
        b.position === "all" ? { ...b, width: value ?? 1 } : b,
      );
      onUpdateNode({ ...node, border: newBorders } as T);
    } else {
      onUpdateNode({
        ...node,
        border: [
          ...borders,
          {
            id: Math.random().toString(36).slice(2),
            position: "all",
            width: value ?? 1,
            color: "#d3d8df",
          },
        ],
      } as T);
    }
  };

  // 更新统一边框颜色 - AgentCode
  const handleBorderColorChange = (color: string) => {
    const borders = tNode?.border || [];
    const allBorder = borders.find((b) => b.position === "all");
    if (allBorder) {
      const newBorders = borders.map((b) =>
        b.position === "all" ? { ...b, color } : b,
      );
      onUpdateNode({ ...node, border: newBorders } as T);
    } else {
      onUpdateNode({
        ...node,
        border: [
          ...borders,
          {
            id: Math.random().toString(36).slice(2),
            position: "all",
            width: 1,
            color,
          },
        ],
      } as T);
    }
  };

  const allBorder = tNode?.border?.find((b) => b.position === "all");

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.frameStyle.title")}
      defaultExpand
    >
      {showBgColor && (
        <div className={styles.row}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.frameStyle.bgColor")}
          </span>
          <ColorPicker
            size="small"
            value={tNode?.bgColor || "#ffffff"}
            onChange={(c) => handleBgColorChange(c.toHexString())}
          />
        </div>
      )}
      {showBgImage && (
        <div className={styles.row}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.frameStyle.bgImage")}
          </span>
          <Input
            size="small"
            className={styles.flexInput}
            value={tNode?.bgImage || ""}
            onChange={handleBgImageChange}
            placeholder="https://... 或 data:image/..."
          />
        </div>
      )}
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.frameStyle.showShadow")}
        </span>
        <Switch
          size="small"
          checked={!!tNode?.showShadow}
          onChange={handleShadowToggle}
        />
      </div>
      {tNode?.showShadow && (
        <div className={styles.row}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.frameStyle.shadow")}
          </span>
          <Input
            size="small"
            className={styles.flexInput}
            value={tNode?.shadow || ""}
            onChange={handleShadowChange}
            placeholder="0 6px 16px -8px rgba(0, 0, 0, 0.08)"
          />
        </div>
      )}

      <div className={styles.section}>
        <div className={styles.sectionTitle}>
          {i18n.text("block.flow.node.frameStyle.padding")}
        </div>
        <div className={styles.boxGrid}>
          {(["top", "right", "bottom", "left"] as const).map((key) => (
            <div key={key} className={styles.boxItem}>
              <span className={styles.miniLabel}>
                {i18n.text(`block.flow.node.frameStyle.${key}`)}
              </span>
              <InputNumber
                size="small"
                className={styles.boxInput}
                min={0}
                max={100}
                controls={false}
                value={tNode?.padding?.[key]}
                onChange={(v) => handlePaddingChange(key, v)}
              />
            </div>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionTitle}>
          {i18n.text("block.flow.node.frameStyle.radius")}
        </div>
        <div className={styles.boxGrid}>
          {(
            ["topLeft", "topRight", "bottomLeft", "bottomRight"] as const
          ).map((key) => (
            <div key={key} className={styles.boxItem}>
              <span className={styles.miniLabel}>
                {i18n.text(`block.flow.node.frameStyle.${key}`)}
              </span>
              <InputNumber
                size="small"
                className={styles.boxInput}
                min={0}
                max={100}
                controls={false}
                value={tNode?.radius?.[key]}
                onChange={(v) => handleRadiusChange(key, v)}
              />
            </div>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionTitle}>
          {i18n.text("block.flow.node.frameStyle.border")}
        </div>
        <div className={styles.row}>
          <span className={styles.label}>
            {i18n.text("block.flow.node.frameStyle.borderWidth")}
          </span>
          <InputNumber
            size="small"
            className={styles.borderWidthInput}
            min={0}
            max={20}
            value={allBorder?.width ?? 0}
            onChange={(v) => handleBorderWidthChange(v)}
          />
        </div>
        {allBorder && allBorder.width ? (
          <div className={styles.row}>
            <span className={styles.label}>
              {i18n.text("block.flow.node.frameStyle.borderColor")}
            </span>
            <ColorPicker
              size="small"
              value={allBorder?.color || "#d3d8df"}
              onChange={(c) => handleBorderColorChange(c.toHexString())}
            />
          </div>
        ) : null}
      </div>
    </FlowCollapse>
  );
};

export default FrameStyleEdit;
