/**
 * 下拉选项支持滚动触底加载的 Select
 *
 * @author AgentCode
 * @date 2026-09-12
 */
import { Select } from "antd";
import { RefSelectProps, SelectProps, SelectValue } from "antd/lib/select";
import * as React from "react";
import { useRef } from "react";

export interface PaginationSelectProps<VT> extends SelectProps<VT> {
  fetchMore?: () => void;
  ref?: React.Ref<RefSelectProps>;
  onSearch?: (value?: string) => void;
}

const NEAR_BOTTOM_PX = 60;
const SEARCH_WAIT_MS = 300;

const PaginationSelect = <VT extends SelectValue = SelectValue>(
  props: PaginationSelectProps<VT> & {
    ref?: React.Ref<RefSelectProps> | undefined;
  },
) => {
  const { fetchMore, loading, onSearch, ...restProps } = props;
  const lastLoadAt = useRef<number>(0);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 搜索输入防抖 - AgentCode
  const scheduleSearch = (value?: string) => {
    if (searchTimer.current) {
      clearTimeout(searchTimer.current);
    }
    searchTimer.current = setTimeout(() => {
      onSearch?.(value);
      searchTimer.current = null;
    }, SEARCH_WAIT_MS);
  };

  React.useEffect(() => {
    return () => {
      if (searchTimer.current) {
        clearTimeout(searchTimer.current);
      }
    };
  }, []);

  // 列表滚动接近底部时请求下一页 - AgentCode
  const handlePopupScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, clientHeight, scrollHeight } =
      e.target as HTMLDivElement;
    const remain = scrollHeight - (scrollTop + clientHeight);
    const now = Date.now();
    if (
      remain <= NEAR_BOTTOM_PX &&
      !loading &&
      now - lastLoadAt.current > 200
    ) {
      lastLoadAt.current = now;
      fetchMore?.();
    }
  };

  return (
    <Select
      showSearch={true}
      onInputKeyDown={(event) => {
        const target = event.target as HTMLInputElement;
        scheduleSearch(target?.value);
      }}
      onSearch={scheduleSearch}
      listHeight={240}
      maxTagTextLength={20}
      maxTagCount={"responsive"}
      onPopupScroll={handlePopupScroll}
      {...restProps}
    />
  );
};

export default PaginationSelect;
