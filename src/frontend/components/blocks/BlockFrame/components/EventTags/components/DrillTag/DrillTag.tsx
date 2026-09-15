import React from "react";
import styles from "./DrillTag.less";
import { useAppDispatch } from "reducers/store";
import { Icon, EllipsisText, Tip } from "components";
import { useI18n } from "hooks";
import { IconType } from "enums";
import { RightOutlined } from "@ant-design/icons";
import classNames from "classnames";
import { onAddToEventItem } from "reducers/frame/eventSlice";

interface DrillTagProps {
  drillEItem: EventAction.EventItem;
  onRemove: (ids: string[]) => void;
}

const DrillTag = (props: DrillTagProps) => {
  const { drillEItem, onRemove } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const pDimensions = drillEItem.params?.dimensions || [];
  const drillDimensions = drillEItem.params?.drillDimensions || [];
  const dDimensions = drillDimensions?.filter(
    (d) => !pDimensions.find((pD) => pD.dsColId === d.dsColId)
  );
  // 下钻到当前选项
  const handleDrillItem = (dsColId: string) => {
    const drillDimensions = drillEItem?.params?.drillDimensions || [];
    const dimensions = drillEItem?.params?.dimensions || [];
    const itemIndex = drillDimensions.findIndex((d) => d.dsColId === dsColId);
    const newDrillDimensions = drillDimensions.filter(
      (_, index) => index <= itemIndex
    );
    const removedDrillDimensions = drillDimensions.filter(
      (_, index) => index > itemIndex
    );
    const newDimensions = dimensions.filter(
      (item) => !removedDrillDimensions.find((r) => r.dsColId === item.dsColId)
    );
    dispatch(
      onAddToEventItem({
        ...drillEItem,
        params: {
          ...drillEItem.params,
          drillDimensions: newDrillDimensions,
          dimensions: newDimensions,
        },
      })
    );
  };
  return (
    <div className={styles.container}>
      <div className={styles.icon}>
        <Tip type={"tooltip"} text={i18n.text("action.type.drill")}>
          <Icon size={16} type={IconType.FILTER} />
        </Tip>
      </div>
      <div className={styles.content}>
        {pDimensions.map((pItem) => {
          const displayText = pItem.name + ": " + pItem.value;
          const allowToDrill = !!drillDimensions.find(
            (item) => item.dsColId === pItem.dsColId
          );
          return (
            <div
              key={pItem.dsColId}
              onClick={
                allowToDrill ? () => handleDrillItem(pItem.dsColId) : null
              }
              className={classNames(styles.drillItem, {
                [styles.allowToDrill]: allowToDrill,
              })}
            >
              <span>
                <Tip text={displayText}>{displayText}</Tip>
              </span>
              <RightOutlined />
            </div>
          );
        })}
        {dDimensions.map((dItem) => {
          return <div key={dItem.dsColId}>{dItem.name}</div>;
        })}
      </div>
      <Icon
        type={IconType.S_CLOSE}
        onClick={() => onRemove([drillEItem.id])}
        button
        size={12}
      />
    </div>
  );
};

export default DrillTag;
