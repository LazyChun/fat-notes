import React, { useMemo } from "react";
import styles from "./RecentlyUsed.less";
import classNames from "classnames";
import { time } from "utils";
import { isEmpty } from "lodash";
import { useI18n } from "hooks";
import { RecentlyItem as RItem } from "./components";
import { RecentlyItem } from "../../TimeSelector";

interface RecentlyUsedProps {
  onUpdateTime: (
    relativeTime: string,
    startTime: string,
    endTime: string
  ) => void;
  onClose: () => void;
  open: boolean;
}

const RecentlyUsed = (props: RecentlyUsedProps) => {
  const { onClose, onUpdateTime, open } = props;
  const i18n = useI18n();
  const local = useMemo(() => {
    return time.getLocalStorage();
  }, []);
  const hanldeSelect = (item: RecentlyItem) => {
    onUpdateTime(item.relativeTime, item.startTime, item.endTime);
    onClose();
  };
  const recentItems = local.get<RecentlyItem[]>("recentlyItems", []);

  if (isEmpty(recentItems)) {
    return null;
  }

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.title)}>
        {i18n.text("time.recently.used.times.title")}
      </div>
      <div className={classNames(styles.content)}>
        {recentItems.map((item, index) => {
          return (
            <RItem
              item={item}
              key={index}
              onSelect={() => hanldeSelect(item)}
            />
          );
        })}
      </div>
    </div>
  );
};

export default RecentlyUsed;
