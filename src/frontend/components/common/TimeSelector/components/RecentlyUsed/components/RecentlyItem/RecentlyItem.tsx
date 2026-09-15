import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./RecentlyItem.less";
import { time } from "utils";
import { useI18n } from "hooks";
import dayjs from "dayjs";
import { RecentlyItem } from "../../../../TimeSelector";
interface RecentlyItemProps {
  onSelect: () => void;
  item: RecentlyItem;
}

const RecentlyItem = (props: RecentlyItemProps) => {
  const { item, onSelect } = props;
  const i18n = useI18n();
  // 依赖 i18n.text：宿主消息异步合并后需重算相对时间文案 - AgentCode
  const text = useMemo(() => {
    if (item.relativeTime) {
      return time.getRelatvieTimeText(i18n.text, item.relativeTime);
    }
    if (item.startTime && item.endTime) {
      const s = dayjs(item.startTime);
      const e = dayjs(item.endTime);
      // 单日范围（日历模式选择）仅显示日期 - AgentCode
      if (s.isValid() && e.isValid() && s.isSame(e, "day")) {
        return s.format("YYYY-MM-DD");
      }
    }
    return item.startTime + " ~ " + item.endTime;
  }, [$.toKey(item), i18n.text]);
  return (
    <div className={classNames(styles.container)} onClick={() => onSelect()}>
      {text}
    </div>
  );
};

export default RecentlyItem;
