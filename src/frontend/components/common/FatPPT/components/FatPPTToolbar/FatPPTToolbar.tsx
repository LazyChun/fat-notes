import React, { useMemo } from "react";
import {
  AppstoreAddOutlined,
  BorderOutlined,
  FileImageOutlined,
  FormOutlined,
  LeftOutlined,
  PlayCircleOutlined,
  RightOutlined,
  DownOutlined,
} from "@ant-design/icons";
import { Button, Segmented, Space, Popover } from "antd";
import styles from "./FatPPTToolbar.less";
import { FatPPTMode, FatPPTShapeType } from "../../FatPPT.types";
import { ShapeIcon } from "../../FatPPT.shapes";

interface FatPPTToolbarProps {
  mode: FatPPTMode;
  readonly?: boolean;
  activeSlideIndex: number;
  slideCount: number;
  onModeChange: (mode: FatPPTMode) => void;
  onAddText: () => void;
  onAddShape: (type?: FatPPTShapeType) => void;
  onAddImage: () => void;
  onPrev: () => void;
  onNext: () => void;
  i18n: I18nFn;
}

const FatPPTToolbar: React.FC<FatPPTToolbarProps> = (props) => {
  const {
    mode,
    readonly,
    activeSlideIndex,
    slideCount,
    onModeChange,
    onAddText,
    onAddShape,
    onAddImage,
    onPrev,
    onNext,
    i18n,
  } = props;

  const renderDragButton = (
    addType: "text" | "shape" | "image",
    icon: React.ReactNode,
    label: string,
    onClick: () => void,
  ) => {
    return (
      <div
        className={styles.dragSource}
        draggable={!readonly}
        onDragStart={(event) => {
          event.dataTransfer.setData("fat-ppt-add-type", addType);
        }}
      >
        <Button icon={icon} onClick={onClick}>
          {label}
        </Button>
      </div>
    );
  };

  const shapeGroups = useMemo(() => [
    {
      title: i18n.text("fatPpt.shape.basic"),
      shapes: [
        "rectangle",
        "rounded-rectangle",
        "ellipse",
        "triangle",
        "right-triangle",
        "diamond",
        "pentagon",
        "hexagon",
        "octagon",
      ] as FatPPTShapeType[],
    },
    {
      title: i18n.text("fatPpt.shape.arrows"),
      shapes: ["arrow-right", "arrow-left", "arrow-up", "arrow-down"] as FatPPTShapeType[],
    },
    {
      title: i18n.text("fatPpt.shape.equation"),
      shapes: ["plus", "minus", "multiply", "divide"] as FatPPTShapeType[],
    },
    {
      title: i18n.text("fatPpt.shape.stars"),
      shapes: ["star", "heart"] as FatPPTShapeType[],
    },
  ], [i18n]);

  const shapeOverlay = (
    <div className={styles.shapeOverlay}>
      {shapeGroups.map((group, index) => (
        <div key={index} className={styles.shapeGroup}>
          <div className={styles.shapeGroupTitle}>{group.title}</div>
          <div className={styles.shapeGrid}>
            {group.shapes.map((type) => (
              <div
                key={type}
                className={styles.shapeItem}
                onClick={() => onAddShape(type)}
                draggable={!readonly}
                onDragStart={(event) => {
                  event.dataTransfer.setData("fat-ppt-add-type", "shape");
                  event.dataTransfer.setData("fat-ppt-add-shape-type", type);
                }}
              >
                <ShapeIcon type={type} strokeWidth={6} fill="transparent" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className={styles.container}>
      <Space wrap size={12}>
        <Segmented
          size="middle"
          value={mode}
          onChange={(value) => {
            onModeChange(value as FatPPTMode);
          }}
          options={[
            {
              label: i18n.text("fatPpt.mode.edit"),
              value: "edit",
            },
            {
              label: i18n.text("fatPpt.mode.present"),
              value: "present",
            },
          ]}
        />
        <Button
          type="text"
          icon={<LeftOutlined />}
          onClick={onPrev}
          disabled={activeSlideIndex <= 0}
        />
        <Button
          type="text"
          icon={<RightOutlined />}
          onClick={onNext}
          disabled={activeSlideIndex >= slideCount - 1}
        />
        <span className={styles.slideIndex}>
          {activeSlideIndex + 1} / {slideCount}
        </span>
        {!readonly && mode === "edit" && (
          <>
            {renderDragButton(
              "text",
              <FormOutlined />,
              i18n.text("fatPpt.action.addText"),
              onAddText,
            )}
            <Popover
              content={shapeOverlay}
              trigger="click"
              placement="bottom"
              arrow={false}
            >
              <Button icon={<BorderOutlined />}>
                {i18n.text("fatPpt.action.addShape")} <DownOutlined style={{ fontSize: 10 }} />
              </Button>
            </Popover>
            {renderDragButton(
              "image",
              <FileImageOutlined />,
              i18n.text("fatPpt.action.addImage"),
              onAddImage,
            )}
          </>
        )}
        {mode === "present" && (
          <Button type="primary" icon={<PlayCircleOutlined />} disabled>
            {i18n.text("fatPpt.mode.present")}
          </Button>
        )}
        {mode === "edit" && (
          <Button icon={<AppstoreAddOutlined />} disabled={readonly}>
            {i18n.text("fatPpt.drag.tip")}
          </Button>
        )}
      </Space>
    </div>
  );
};

export default FatPPTToolbar;
