import React, { useEffect } from "react";
import styles from "./EventTags.less";
import { useBlockEvents } from "hooks";
import { DrillTag, InTag, OutTag } from "./components";
import { When } from "react-if";
import { isEmpty } from "lodash";
import { BlockType } from "enums";

interface EventTagsProps {
  bConfig: Block.Item;
  inConfig: boolean;
}

// 事件标签
const EventTags = (props: EventTagsProps) => {
  const { bConfig, inConfig } = props;
  const {
    fromEItems,
    toEItems,
    drillEItem,
    hasEvents,
    fromTags,
    toTags,
    onRemoveEventItems,
  } = useBlockEvents({
    bConfig,
  });

  const isFormLikeWidget =
    bConfig.type === BlockType.form ||
    bConfig.type === BlockType.input ||
    bConfig.type === BlockType.datePicker ||
    bConfig.type === BlockType.switch ||
    bConfig.type === BlockType.radio ||
    bConfig.type === BlockType.checkbox ||
    bConfig.type === BlockType.select ||
    bConfig.type === BlockType.mulitSelect ||
    bConfig.type === BlockType.slider ||
    bConfig.type === BlockType.autoComplete ||
    bConfig.type === BlockType.colorPicker ||
    bConfig.type === BlockType.cascader ||
    bConfig.type === BlockType.rate ||
    bConfig.type === BlockType.button;
  const hideRelateLabel =
    bConfig.type === BlockType.filter ||
    bConfig.type === BlockType.timeFilter ||
    bConfig.type === BlockType.variable ||
    (bConfig.commonOptions?.hideRelateLabel ?? isFormLikeWidget);
  const hideEventTags = bConfig.commonOptions?.hideEventTags || [];
  const hideTrigger = hideEventTags.includes("trigger");
  const hideReceive = hideEventTags.includes("receive");
  const showFromTags = !hideTrigger && !isEmpty(fromTags);
  const showToTags = !hideReceive && !isEmpty(toTags);
  const showDrillTag = !hideTrigger && !!drillEItem;
  const hasVisibleTags = showFromTags || showToTags || showDrillTag;

  return hasEvents && hasVisibleTags && !inConfig && !hideRelateLabel ? (
    <div
      id={`eventTags_${bConfig.boardId}_${bConfig.id}`}
      className={styles.container}
    >
      <When condition={showFromTags}>
        <div className={styles.tagsWrap}>
          {fromTags.map((tag) => {
            return (
              <OutTag key={tag.id} outTag={tag} onRemove={onRemoveEventItems} />
            );
          })}
        </div>
      </When>
      <When condition={showToTags}>
        <div className={styles.tagsWrap}>
          {toTags.map((tag) => {
            return (
              <InTag key={tag.id} inTag={tag} onRemove={onRemoveEventItems} />
            );
          })}
        </div>
      </When>
      <When condition={showDrillTag}>
        <DrillTag drillEItem={drillEItem} onRemove={onRemoveEventItems} />
      </When>
    </div>
  ) : null;
};

export default EventTags;
