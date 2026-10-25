import React from "react";
import styles from "./CarouselDisplay.less";
import classNames from "classnames";
import { useI18n } from "hooks";
import {
  DisplayCollapse,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
  DisplayBox,
  DisplayHighLight,
} from "../Common";
import { FatForm } from "components";
import { InputNumber, Radio, Select, Switch } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { CarouselSlides } from "./components";

const CarouselDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const carousel = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.carousel,
  );
  const slides = carousel?.slides || [];
  const patch = (path: string, value: unknown) => {
    dispatch(onUpdateEditBlock({ path, value }));
  };
  const selectedId = slides.some((slide) => slide.id === carousel?.selectedBox)
    ? carousel?.selectedBox
    : slides[0]?.id;

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.carousel.display.initSlide")}
                </DisplayHighLight>
              }
            >
              <Select
                style={{ width: "100%" }}
                value={selectedId}
                onChange={(value) =>
                  patch("options.carousel.selectedBox", value)
                }
                options={slides.map((slide, index) => ({
                  value: slide.id,
                  label:
                    slide.customName ||
                    i18n.text("block.carousel.slideName") + (index + 1),
                }))}
              />
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.carousel.display.autoplay")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!carousel?.autoplay}
                onChange={(checked) =>
                  patch("options.carousel.autoplay", checked)
                }
              />
            </FatForm.Item>
          </DisplayBox>
          {carousel?.autoplay ? (
            <>
              <DisplayBox>
                <FatForm.Item
                  label={
                    <DisplayHighLight>
                      {i18n.text("block.carousel.display.autoplaySpeed")}
                    </DisplayHighLight>
                  }
                >
                  <InputNumber
                    min={1}
                    max={3600}
                    style={{ width: 160 }}
                    suffix={i18n.text(
                      "block.carousel.display.autoplaySpeed.unit",
                    )}
                    value={carousel.autoplaySpeed || 3}
                    onChange={(value) => {
                      if (typeof value !== "number") {
                        return;
                      }
                      patch("options.carousel.autoplaySpeed", value);
                    }}
                  />
                </FatForm.Item>
              </DisplayBox>
              <DisplayBox>
                <FatForm.Item
                  label={
                    <DisplayHighLight>
                      {i18n.text("block.carousel.display.pauseOnHover")}
                    </DisplayHighLight>
                  }
                >
                  <Switch
                    checked={carousel.pauseOnHover !== false}
                    onChange={(checked) =>
                      patch("options.carousel.pauseOnHover", checked)
                    }
                  />
                </FatForm.Item>
              </DisplayBox>
            </>
          ) : null}
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.carousel.display.effect")}
                </DisplayHighLight>
              }
            >
              <Radio.Group
                value={carousel?.effect || "scrollx"}
                onChange={(event) =>
                  patch("options.carousel.effect", event.target.value)
                }
              >
                <Radio.Button value="scrollx">
                  <DisplayHighLight>
                    {i18n.text("block.carousel.display.effect.scroll")}
                  </DisplayHighLight>
                </Radio.Button>
                <Radio.Button value="fade">
                  <DisplayHighLight>
                    {i18n.text("block.carousel.display.effect.fade")}
                  </DisplayHighLight>
                </Radio.Button>
              </Radio.Group>
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.carousel.display.speed")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                min={0}
                max={10000}
                style={{ width: 160 }}
                suffix={i18n.text("block.carousel.display.speed.unit")}
                value={typeof carousel?.speed === "number" ? carousel.speed : 500}
                onChange={(value) => {
                  if (typeof value !== "number") {
                    return;
                  }
                  patch("options.carousel.speed", value);
                }}
              />
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.carousel.display.infinite")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={carousel?.infinite !== false}
                onChange={(checked) =>
                  patch("options.carousel.infinite", checked)
                }
              />
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.carousel.display.dots")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={carousel?.dots !== false}
                onChange={(checked) => patch("options.carousel.dots", checked)}
              />
            </FatForm.Item>
          </DisplayBox>
          {carousel?.dots !== false ? (
            <DisplayBox>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.carousel.display.dotPlacement")}
                  </DisplayHighLight>
                }
              >
                <Radio.Group
                  value={carousel?.dotPlacement || "bottom"}
                  onChange={(event) =>
                    patch("options.carousel.dotPlacement", event.target.value)
                  }
                >
                  <Radio.Button value="top">
                    <DisplayHighLight>
                      {i18n.text("common.position.top")}
                    </DisplayHighLight>
                  </Radio.Button>
                  <Radio.Button value="bottom">
                    <DisplayHighLight>
                      {i18n.text("common.position.bottom")}
                    </DisplayHighLight>
                  </Radio.Button>
                  <Radio.Button value="start">
                    <DisplayHighLight>
                      {i18n.text("common.position.left")}
                    </DisplayHighLight>
                  </Radio.Button>
                  <Radio.Button value="end">
                    <DisplayHighLight>
                      {i18n.text("common.position.right")}
                    </DisplayHighLight>
                  </Radio.Button>
                </Radio.Group>
              </FatForm.Item>
            </DisplayBox>
          ) : null}
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.carousel.display.arrows")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!carousel?.arrows}
                onChange={(checked) =>
                  patch("options.carousel.arrows", checked)
                }
              />
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.carousel.display.draggable")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={carousel?.draggable !== false}
                onChange={(checked) =>
                  patch("options.carousel.draggable", checked)
                }
              />
            </FatForm.Item>
          </DisplayBox>
        </FatForm>
      </DisplayCollapse>
      <CarouselSlides />
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default CarouselDisplay;
