import { useSafeState } from "ahooks";
import { useEffect, Reducer, useReducer } from "react";

interface UsePaginationItemsProps {
  url: string;
  // 初始参数
  params?: object;
  pagination?: Query.Pagination;
}

type PaginationAction = {
  type: "PAGE_SIZE" | "PAGE" | "SORT" | "ORDER" | "ALL";
  value: string | number;
  pagination?: Query.Pagination;
};

const paginationReducer: Reducer<Query.Pagination, PaginationAction> = (
  state,
  action,
) => {
  switch (action.type) {
    case "PAGE_SIZE":
      return { ...state, pageSize: Number(action.value) };
    case "PAGE":
      return { ...state, page: Number(action.value) };
    case "SORT":
      return { ...state, sort: String(action.value) };
    case "ORDER":
      return { ...state, order: String(action.value) };
    case "ALL":
      return action.pagination;
    default:
      return state;
  }
};

// 分页查询hook
const usePaginationItems = <T = Db.DbRow>(props: UsePaginationItemsProps) => {
  const { url, pagination: pInfo = { page: 1, pageSize: 10 }, params } = props;
  const [selectedKeys, setSelectedKeys] = useSafeState<string[]>([]);
  // 加载状态
  const [loading, setLoading] = useSafeState(false);
  // 总条数
  const [count, setCount] = useSafeState(0);
  // 当前选项
  const [items, setItems] = useSafeState<T[]>([]);

  const [pagination, dispatchPagination] = useReducer(paginationReducer, {
    ...pInfo,
  });

  useEffect(() => {
    dispatchPagination({ type: "ALL", value: "", pagination: { ...pInfo } });
  }, [JSON.stringify(pInfo)]);

  // 查询数据项
  const qryItems = async () => {
    setLoading(true);
    const resp = await $.post<Query.PaginationResult<T>>(url, {
      ...params,
      pagination,
    });
    if (resp.isOk) {
      const result = resp.data;
      setCount(result.count);
      setItems(result.items);
    }
    setLoading(false);
  };

  useEffect(() => {
    qryItems();
  }, [$.toKey(params, pagination)]);

  const onPageSize = (pageSize: number) =>
    dispatchPagination({ type: "PAGE_SIZE", value: pageSize });
  const onPage = (page: number) =>
    dispatchPagination({ type: "PAGE", value: page });
  const onSort = (sort: string) =>
    dispatchPagination({ type: "SORT", value: sort });
  const onOrder = (order: string) =>
    dispatchPagination({ type: "ORDER", value: order });
  const onQuery = () => {
    qryItems();
  };
  const onSortItems = (newItems: T[]) => {
    setItems(newItems);
  };
  return {
    count,
    items,
    loading,
    selectedKeys,
    pagination,
    onSelectKeys: setSelectedKeys,
    onPageSize,
    onPage,
    onOrder,
    onSort,
    onQuery,
    onSortItems,
  };
};

export default usePaginationItems;
