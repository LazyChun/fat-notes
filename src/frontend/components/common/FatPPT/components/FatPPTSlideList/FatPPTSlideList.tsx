import React from "react";
import {
  CopyOutlined,
  DeleteOutlined,
  FileAddOutlined,
} from "@ant-design/icons";
import { Button, Empty } from "antd";
import classNames from "classnames";
import styles from "./FatPPTSlideList.less";
import { FatPPTSlide } from "../../FatPPT.types";

interface FatPPTSlideListProps {
  slides: FatPPTSlide[];
  activeIndex: number;
  readonly?: boolean;
  onSelect: (index: number) => void;
  onAdd: () => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
  i18n: I18nFn;
}

const FatPPTSlideList: React.FC<FatPPTSlideListProps> = (props) => {
  const {
    slides,
    activeIndex,
    readonly,
    onSelect,
    onAdd,
    onDuplicate,
    onDelete,
    i18n,
  } = props;

  if (!slides.length) {
    return (
      <div className={styles.emptyWrap}>
        <Empty description={i18n.text("common.data.empty")} />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span>{i18n.text("fatPpt.sidebar.slides")}</span>
        {!readonly && (
          <Button type="text" size="small" icon={<FileAddOutlined />} onClick={onAdd}>
            {i18n.text("fatPpt.action.addSlide")}
          </Button>
        )}
      </div>
      <div className={styles.list}>
        {slides.map((slide, index) => {
          return (
            <div
              key={slide.id}
              className={classNames(styles.item, {
                [styles.active]: index === activeIndex,
              })}
              onClick={() => {
                onSelect(index);
              }}
            >
              <div className={styles.preview}>
                <div className={styles.index}>{index + 1}</div>
                <div
                  className={styles.canvas}
                  style={{
                    background: slide.backgroundColor,
                  }}
                >
                  {slide.elements.slice(0, 4).map((element) => {
                    return (
                      <div
                        key={element.id}
                        className={styles.canvasElement}
                        style={{
                          left: `${(element.x / slide.width) * 100}%`,
                          top: `${(element.y / slide.height) * 100}%`,
                          width: `${Math.max((element.width / slide.width) * 100, 8)}%`,
                          height: `${Math.max((element.height / slide.height) * 100, 6)}%`,
                          background:
                            element.type === "shape"
                              ? element.style.fill || "#d9d9d9"
                              : "rgba(22, 119, 255, 0.15)",
                          borderRadius:
                            element.shapeType === "ellipse" ? 9999 : (element.style.borderRadius ?? 6),
                        }}
                      />
                    );
                  })}
                </div>
              </div>
              <div className={styles.info}>
                <div className={styles.title}>{slide.title}</div>
                <div className={styles.meta}>
                  {i18n.text("fatPpt.slide.elementCount", {
                    total: String(slide.elements.length),
                  })}
                </div>
              </div>
              {!readonly && (
                <div className={styles.actions}>
                  <Button
                    type="text"
                    size="small"
                    icon={<CopyOutlined />}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDuplicate(index);
                    }}
                  />
                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    disabled={slides.length <= 1}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDelete(index);
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default FatPPTSlideList;
