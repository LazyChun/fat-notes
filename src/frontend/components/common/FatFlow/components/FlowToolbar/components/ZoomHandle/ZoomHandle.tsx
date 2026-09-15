import React from "react";
import styles from "./ZoomHandle.less";
import { Slider, Select, Dropdown } from "antd";
import classNames from "classnames";
import { useI18n } from "hooks";
import { When } from "react-if";
import { Tip, EllipsisText } from "components";

interface ZoomHandleProps {
  // 缩放类型 auto-自适应  custom-自定义缩放值
  zoomType: "atuo" | "custom" | string;
  // 缩放值
  zoom: number;
  // 更新zoom
  onUpdateZoom?: (zoom: number) => void;
  // 更新zoomType
  onUpdateZoomType?: (zoomType: string) => void;
  isVertical?: boolean;
  isBgDark: boolean;
  onAutoFit: () => void;
}

const ZoomHandle = (props: ZoomHandleProps) => {
  const {
    zoom,
    zoomType,
    onUpdateZoom,
    onUpdateZoomType,
    isVertical,
    isBgDark,
    onAutoFit,
  } = props;
  const i18n = useI18n();

  return (
    <div
      className={classNames(styles.container, {
        [styles.vertical]: isVertical,
      })}
    >
      <When condition={isVertical}>
        <Dropdown
          trigger={["click"]}
          menu={{
            items: [
              {
                key: "auto",
                label:
                  zoomType === "auto" ? (
                    <span style={{ color: "#006aff" }}>
                      {i18n.text("block.flow.zoom.auto")}
                    </span>
                  ) : (
                    i18n.text("block.flow.zoom.auto")
                  ),
                onClick: () => {
                  onUpdateZoomType?.("auto");
                  onAutoFit();
                },
              },
              {
                key: "custom",
                label:
                  zoomType === "custom" ? (
                    <span style={{ color: "#006aff" }}>
                      {i18n.text("block.flow.zoom.custom")}
                    </span>
                  ) : (
                    i18n.text("block.flow.zoom.custom")
                  ),
                onClick: () => {
                  onUpdateZoomType?.("custom");
                },
              },
            ],
          }}
        >
          <Tip text={i18n.text("block.flow.zoom." + zoomType) + `(${zoom}%)`}>
            <div
              className={classNames(styles.zoomText, {
                [styles.dark]: isBgDark,
              })}
            >
              <When condition={zoomType === "auto"}>
                <div className={styles.autoScale}>A</div>
              </When>
              {zoom}%
            </div>
          </Tip>
        </Dropdown>
      </When>
      <When condition={!isVertical}>
        <Select
          className={styles.rangeType}
          value={zoomType}
          onSelect={(v) => onUpdateZoomType?.(v)}
          size={"small"}
          labelRender={(item) => {
            return <Tip text={item.label}>{`(${zoom}%)`}</Tip>;
          }}
        >
          <Select.Option value={"auto"}>
            <span onClick={() => onAutoFit()}>
              <EllipsisText>{i18n.text("block.flow.zoom.auto")}</EllipsisText>
            </span>
          </Select.Option>
          <Select.Option value={"custom"}>
            <EllipsisText>{i18n.text("block.flow.zoom.custom")}</EllipsisText>
          </Select.Option>
        </Select>
      </When>

      <When condition={zoomType === "custom"}>
        <Slider
          tooltip={{
            formatter: (value) => {
              return value + "%";
            },
          }}
          value={zoom}
          vertical={isVertical}
          onChange={(v: number) => onUpdateZoom?.(v)}
          className={isVertical ? styles.verticalRangeBar : styles.rangeBar}
          min={10}
          max={200}
        />
      </When>
    </div>
  );
};

export default ZoomHandle;
