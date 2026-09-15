import { createContext } from "react";
import { basic } from "utils";

interface QueryContextType {
  query: Block.Query;
  // 更新query
  updateQuery: (query?: Block.Query) => void;
  // 更新配置
  onUpdateConfig: (item: Block.Item) => void;
  item?: Block.Item;
  open: boolean;
  setOpen: (b: boolean) => void;
}

export const QueryContext = createContext<QueryContextType>({
  query: {
    id: basic.uuid(),
    refId: "A",
    type: "query",
    queryMode: "metric",
    show: true,
  },
  item: undefined,
  updateQuery: () => {},
  onUpdateConfig: () => {},
  open: true,
  setOpen: () => {},
});
