import React from "react";
import {
  DeleteOutlined,
  FontSizeOutlined,
  HighlightOutlined,
  PictureOutlined,
} from "@ant-design/icons";
import { Button, Input, InputNumber, Select, Space, ColorPicker } from "antd";
import styles from "./FatPPTPropertyPanel.less";
import {
  FatPPTAnimationType,
  FatPPTElement,
  FatPPTSlide,
} from "../../FatPPT.types";

interface FatPPTPropertyPanelProps {
  slide?: FatPPTSlide;
  element?: FatPPTElement;
  readonly?: boolean;
  onUpdateSlide: (patch: Partial<FatPPTSlide>) => void;
  onUpdateElement: (patch: Partial<FatPPTElement>) => void;
  onDeleteElement: () => void;
  i18n: I18nFn;
}

const animationOptions: { labelKey: string; value: FatPPTAnimationType }[] = [
  { labelKey: "fatPpt.animation.none", value: "none" },
  { labelKey: "fatPpt.animation.fade", value: "fade" },
  { labelKey: "fatPpt.animation.slideLeft", value: "slide-left" },
  { labelKey: "fatPpt.animation.slideUp", value: "slide-up" },
  { labelKey: "fatPpt.animation.zoom", value: "zoom" },
];

const FatPPTPropertyPanel: React.FC<FatPPTPropertyPanelProps> = (props) => {
  const {
    slide,
    element,
    readonly,
    onUpdateSlide,
    onUpdateElement,
    onDeleteElement,
    i18n,
  } = props;

  return (
    <div className={styles.container}>
      <div className={styles.section}>
        <div className={styles.sectionTitle}>
          {i18n.text("fatPpt.sidebar.slideSettings")}
        </div>
        <div className={styles.field}>
          <span>{i18n.text("common.title")}</span>
          <Input
            style={{ width: 120 }}
            value={slide?.title}
            disabled={readonly}
            onChange={(event) => {
              onUpdateSlide({
                title: event.target.value,
              });
            }}
          />
        </div>
        <div className={styles.field}>
          <span>{i18n.text("fatPpt.field.backgroundColor")}</span>
          <ColorPicker
            value={slide?.backgroundColor}
            disabled={readonly}
            onChange={(color, hex) => {
              onUpdateSlide({
                backgroundColor: hex,
              });
            }}
            showText
          />
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionTitle}>
          {i18n.text("fatPpt.sidebar.properties")}
        </div>
        {!element ? (
          <div className={styles.empty}>
            {i18n.text("fatPpt.empty.selectElement")}
          </div>
        ) : (
          <>
            <div className={styles.field}>
              <span>{i18n.text("common.title")}</span>
              <Input
                style={{ width: 100 }}
                value={element.name}
                disabled={readonly}
                onChange={(event) => {
                  onUpdateElement({
                    name: event.target.value,
                  });
                }}
              />
            </div>
            {element.type === "image" && (
              <div className={styles.field}>
                <span>{i18n.text("fatPpt.field.imageUrl")}</span>
                <Input
                  style={{ width: 150 }}
                  value={element.src}
                  disabled={readonly}
                  prefix={<PictureOutlined />}
                  onChange={(event) => {
                    onUpdateElement({
                      src: event.target.value,
                    });
                  }}
                />
              </div>
            )}
            <div className={styles.inlineFields}>
              <div className={styles.field}>
                <span>X</span>
                <InputNumber
                  style={{ width: 70 }}
                  value={element.x}
                  controls={false}
                  disabled={readonly}
                  onChange={(value) => {
                    onUpdateElement({
                      x: Number(value || 0),
                    });
                  }}
                />
              </div>
              <div className={styles.field}>
                <span>Y</span>
                <InputNumber
                  style={{ width: 70 }}
                  value={element.y}
                  controls={false}
                  disabled={readonly}
                  onChange={(value) => {
                    onUpdateElement({
                      y: Number(value || 0),
                    });
                  }}
                />
              </div>
            </div>
            <div className={styles.inlineFields}>
              <div className={styles.field}>
                <span>W</span>
                <InputNumber
                  style={{ width: 70 }}
                  value={element.width}
                  min={20}
                  controls={false}
                  disabled={readonly}
                  onChange={(value) => {
                    onUpdateElement({
                      width: Number(value || 20),
                    });
                  }}
                />
              </div>
              <div className={styles.field}>
                <span>H</span>
                <InputNumber
                  style={{ width: 70 }}
                  value={element.height}
                  min={20}
                  controls={false}
                  disabled={readonly}
                  onChange={(value) => {
                    onUpdateElement({
                      height: Number(value || 20),
                    });
                  }}
                />
              </div>
              <div className={styles.field}>
                <span>{i18n.text("fatPpt.field.rotation") || "R"}</span>
                <InputNumber
                  style={{ width: 70 }}
                  value={element.rotation || 0}
                  controls={false}
                  disabled={readonly}
                  onChange={(value) => {
                    onUpdateElement({
                      rotation: Number(value || 0),
                    });
                  }}
                />
              </div>
            </div>
            {element.type === "text" && (
              <div className={styles.inlineFields}>
                <div className={styles.field}>
                  <InputNumber
                    style={{ width: 60 }}
                    value={element.style.fontSize}
                    min={10}
                    controls={false}
                    disabled={readonly}
                    prefix={<FontSizeOutlined />}
                    onChange={(value) => {
                      onUpdateElement({
                        style: {
                          ...element.style,
                          fontSize: Number(value || 12),
                        },
                      });
                    }}
                  />
                </div>
                <div className={styles.field}>
                  <span>{i18n.text("fatPpt.field.textColor")}</span>
                  <ColorPicker
                    value={element.style.color}
                    disabled={readonly}
                    onChange={(color, hex) => {
                      onUpdateElement({
                        style: {
                          ...element.style,
                          color: hex,
                        },
                      });
                    }}
                  />
                </div>
              </div>
            )}
            {element.type !== "image" && (
              <div className={styles.inlineFields}>
                <div className={styles.field}>
                  <span>{i18n.text("fatPpt.field.fillColor")}</span>
                  <ColorPicker
                    value={element.style.fill || element.style.backgroundColor}
                    disabled={readonly}
                    onChange={(color, hex) => {
                      onUpdateElement({
                        style: {
                          ...element.style,
                          fill: hex,
                          backgroundColor:
                            element.type === "text"
                              ? hex
                              : element.style.backgroundColor,
                        },
                      });
                    }}
                  />
                </div>
                <div className={styles.field}>
                  <span>{i18n.text("fatPpt.field.borderColor")}</span>
                  <ColorPicker
                    value={element.style.border?.color}
                    disabled={readonly}
                    onChange={(color, hex) => {
                      onUpdateElement({
                        style: {
                          ...element.style,
                          stroke: hex,
                          border: {
                            ...element.style.border,
                            color: hex,
                          },
                        },
                      });
                    }}
                  />
                </div>
              </div>
            )}
            <div className={styles.inlineFields}>
              <div className={styles.field}>
                <span>{i18n.text("fatPpt.field.animation")}</span>
                <Select
                  style={{ width: 90 }}
                  value={element.animation.type}
                  disabled={readonly}
                  options={animationOptions.map((item) => {
                    return {
                      label: i18n.text(item.labelKey),
                      value: item.value,
                    };
                  })}
                  onChange={(value) => {
                    onUpdateElement({
                      animation: {
                        ...element.animation,
                        type: value,
                      },
                    });
                  }}
                />
              </div>
              <div className={styles.field}>
                <span>{i18n.text("fatPpt.field.duration")}</span>
                <InputNumber
                  style={{ width: 60 }}
                  value={element.animation.duration}
                  min={0}
                  step={0.1}
                  controls={false}
                  disabled={readonly}
                  onChange={(value) => {
                    onUpdateElement({
                      animation: {
                        ...element.animation,
                        duration: Number(value || 0),
                      },
                    });
                  }}
                />
              </div>
            </div>
            <div className={styles.field}>
              <span>{i18n.text("fatPpt.field.delay")}</span>
              <InputNumber
                style={{ width: 60 }}
                value={element.animation.delay}
                min={0}
                step={0.1}
                controls={false}
                disabled={readonly}
                onChange={(value) => {
                  onUpdateElement({
                    animation: {
                      ...element.animation,
                      delay: Number(value || 0),
                    },
                  });
                }}
              />
            </div>
            {!readonly && (
              <div className={styles.footer}>
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={onDeleteElement}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default FatPPTPropertyPanel;
