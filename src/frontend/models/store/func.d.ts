namespace FuncState {
  export interface FuncTab {
    funcId: string;
    funcName?: string;
    description?: string;
    tags?: string[];
    boardId?: string;
    bookId?: string;
    panelW?: number;
    panelH?: number;
    createTime?: string;
    lastUpdatedTime?: string;
  }

  export interface FuncIndexItem {
    funcId: string;
    funcName?: string;
    description?: string;
    tags?: string[];
    boardId?: string;
    bookId?: string;
    panelW?: number;
    panelH?: number;
    createTime?: string;
    lastUpdatedTime?: string;
  }

  export interface FuncsFilterValue {
    searchText: string;
    tags: string[];
  }

  export interface Value {
    activeFuncId: string;
    tabs: FuncTab[];
    funcsListLoading: boolean;
    funcsListItems: FuncIndexItem[];
    funcsFilterValue: FuncsFilterValue;
  }
}
