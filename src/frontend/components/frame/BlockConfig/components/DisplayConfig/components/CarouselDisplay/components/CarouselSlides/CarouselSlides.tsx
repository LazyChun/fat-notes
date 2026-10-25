import React from "react";
import { Button } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { DisplayCollapse, DisplayHighLight } from "../../../Common";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { useI18n } from "hooks";
import styles from "./CarouselSlides.less";
import { CarouselSlideItem } from "./components";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { basic } from "utils";

// 幻灯片配置：新增、重命名、删除
const CarouselSlides = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const carousel = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.carousel,
  );
  const slides = carousel?.slides || [];

  const updateCarousel = (extra: Partial<BlockOptions.Carousel>) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.carousel",
        value: { ...carousel, slides, ...extra },
      }),
    );
  };

  const handleRemove = (slideId: string) => {
    const nextSlides = slides.filter((slide) => slide.id !== slideId);
    const extra: Partial<BlockOptions.Carousel> = { slides: nextSlides };
    if (carousel?.selectedBox === slideId) {
      extra.selectedBox = nextSlides[0]?.id;
    }
    updateCarousel(extra);
  };

  const handleRename = (slideId: string, customName: string) => {
    updateCarousel({
      slides: slides.map((slide) =>
        slide.id === slideId ? { ...slide, customName } : slide,
      ),
    });
  };

  const handleAdd = () => {
    const slide: BlockOptions.CarouselSlide = {
      id: basic.uuid(),
      blocks: [],
    };
    updateCarousel({ slides: slides.concat(slide) });
  };

  return (
    <DisplayCollapse
      defaultExpand={true}
      title={i18n.text("block.carousel.display.slides")}
    >
      <div className={styles.container}>
        {slides.map((slide, index) => {
          return (
            <CarouselSlideItem
              key={slide.id}
              slide={slide}
              index={index}
              canRemove={slides.length > 1}
              onRemove={handleRemove}
              onRename={(name) => handleRename(slide.id, name)}
            />
          );
        })}
        <Button
          type="primary"
          size="small"
          style={{ marginTop: 4 }}
          onClick={handleAdd}
          icon={<PlusOutlined />}
        >
          <DisplayHighLight>
            {i18n.text("block.carousel.display.slides.add")}
          </DisplayHighLight>
        </Button>
      </div>
    </DisplayCollapse>
  );
};

export default CarouselSlides;
