import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./QuickRanges.less";
import { Input, List } from "antd";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";
import { time } from "utils";
import { matchPinyin } from "@/utils/pinyinMatch";
import { RangeItem } from "./components";

interface QuickRangesProps {
  // 更新时间
  onUpdateTime: (
    relativeTime: string,
    startTime: string,
    endTime: string
  ) => void;
  relativeTime?: string;
  onClose: () => void;
}

// 快速选择范围
const QuickRanges = (props: QuickRangesProps) => {
  const { onUpdateTime, relativeTime, onClose } = props;
  const i18n = useI18n();
  const [searchValue, setSearchValue] = useSafeState("");
  // 依赖 i18n.text：宿主消息异步合并进插件 IntlProvider 后需重算选项文案 - AgentCode
  const timeOptions = useMemo(() => {
    const options = time.relativeTimeOptions(i18n.text);
    return options.filter((item) => matchPinyin(item.text, searchValue));
  }, [i18n.text, searchValue]);

  const hanldeSelect = (rTime: string) => {
    onUpdateTime(rTime, "", "");
    onClose();
  };

  return (
    <div className={classNames(styles.container)}>
      <Input.Search
        placeholder={i18n.text("time.search.relativeTime.placeholder")}
        value={searchValue}
        onChange={(e) => setSearchValue(e.target.value)}
      />
      <div className={classNames(styles.content)}>
        {timeOptions.map((item) => {
          return (
            <RangeItem
              key={item.rTime}
              onSelect={() => hanldeSelect(item.rTime)}
              value={relativeTime}
              searchText={searchValue}
              item={item}
            />
          );
        })}
      </div>
    </div>
  );
};

export default QuickRanges;
