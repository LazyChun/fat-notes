// 分页下拉加载 hook
// 页码保存在 ref 中供请求闭包读取，渲染态只保留列表、总数与加载标记；
// 请求由自增的 fetchTick 驱动，参数变化时自动回到第一页重新拉取。

import { useEffect, useRef } from "react";
import { useSafeState } from "ahooks";
import { omit } from "lodash";

export interface UseDropdownFetchProps {
  url: string;
  params?: object;
  pageSize?: number;
  skip?: boolean;
}

const useDropdownFetch = <T>(props: UseDropdownFetchProps) => {
  const { url, params, skip, pageSize = 20 } = props;
  const [items, setItems] = useSafeState<T[]>([]);
  const [lastPageItems, setLastPageItems] = useSafeState<T[]>([]);
  const [pageNo, setPageNo] = useSafeState(1);
  const pageNoRef = useRef(1);
  const [fetchTick, setFetchTick] = useSafeState(0);
  const [total, setTotal] = useSafeState(0);
  const [onceLoaded, setLoaded] = useSafeState(false);
  const [loading, setLoading] = useSafeState(false);
  const loadCurrentPage = async () => {
    const page = pageNoRef.current;
    setLoading(true);
    const resp = await $.post<Query.PaginationResult<T>>(url, {
      ...omit(params, ["pageSize"]),
      pagination: {
        pageSize,
        page,
      },
    });
    if (resp.isOk) {
      const result = resp.data;
      setLastPageItems(result.items || []);
      setItems((prev) =>
        page === 1 ? result.items || [] : [...prev, ...(result.items || [])],
      );
      setTotal(result.count || 0);
    } else {
      setLastPageItems([]);
      setItems([]);
      setTotal(0);
    }
    setLoaded(true);
    setLoading(false);
  };

  // 是否已无更多数据
  const loadingOver =
    (pageNo * pageSize >= total || lastPageItems.length < pageSize) &&
    onceLoaded;

  useEffect(() => {
    if (fetchTick > 0) {
      loadCurrentPage();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchTick]);

  // 参数变化时回到第一页重新加载
  useEffect(() => {
    if (!skip) {
      pageNoRef.current = 1;
      setPageNo(1);
      setFetchTick((t) => t + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [$.toKey(params)]);

  const fetchMore = () => {
    pageNoRef.current += 1;
    setPageNo(pageNoRef.current);
    if (!loadingOver) {
      setFetchTick((t) => t + 1);
    }
  };

  const refresh = () => {
    pageNoRef.current = 1;
    setPageNo(1);
    setFetchTick((t) => t + 1);
  };

  return { items, loading, loadingOver, refresh, fetchMore };
};

export default useDropdownFetch;
