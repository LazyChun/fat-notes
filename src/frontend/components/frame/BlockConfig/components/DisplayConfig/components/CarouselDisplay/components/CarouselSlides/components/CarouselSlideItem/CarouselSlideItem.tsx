import React from "react";
import { DisplayBox } from "../../../../../Common";
import { useI18n } from "hooks";
import styles from "./CarouselSlideItem.less";
import { Input } from "antd";
import { Icon } from "components";
import { IconType } from "enums";
import { isEmpty } from "lodash";
import { When } from "react-if";

interface CarouselSlideItemProps {
  slide: BlockOptions.CarouselSlide;
  index: number;
  canRemove: boolean;
  onRename: (name: string) => void;
  onRemove: (slideId: string) => void;
}

const CarouselSlideItem = (props: CarouselSlideItemProps) => {
  const { slide, index, canRemove, onRename, onRemove } = props;
  const i18n = useI18n();

  const handleDelete = async () => {
    if (isEmpty(slide?.blocks)) {
      onRemove(slide.id);
      return;
    }
    const confirmed = await $.confirm(
      i18n.text("block.carousel.display.slide.delete.title"),
      i18n.text("block.carousel.display.slide.delete.hint"),
    );
    if (confirmed) {
      onRemove(slide.id);
    }
  };

  return (
    <DisplayBox className={styles.container}>
      <div className={styles.box}>
        <div className={styles.content}>
          <Input
            placeholder={i18n.text("block.carousel.slideName") + (index + 1)}
            value={slide?.customName}
            maxLength={100}
            onChange={(event) => onRename(event.target.value)}
          />
        </div>
        <div className={styles.remove}>
          <When condition={canRemove}>
            <Icon
              size={16}
              onClick={handleDelete}
              type={IconType.TRASH}
              button
            />
          </When>
        </div>
      </div>
    </DisplayBox>
  );
};

export default CarouselSlideItem;
