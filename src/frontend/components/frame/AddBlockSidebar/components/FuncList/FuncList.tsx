import React, { useCallback, useEffect, useMemo, useState } from "react";
import classNames from "classnames";
import styles from "./FuncList.less";
import { Empty, Spin } from "antd";
import { useI18n } from "hooks";
import { isEmpty, trim } from "lodash";
import { FuncListItem } from "./components";
import { useAppSelector } from "reducers/store";
import { selectAppliedAddBarLayout } from "reducers/settings/componentConfSlice";
import { selectVisibleAddBarFunctions } from "@/utils/addBarLayout";

interface FuncIndexItem {
  funcId: string;
  funcName?: string;
  description?: string;
  funcDesc?: string;
  boardId?: string;
  bookId?: string;
  createTime?: string;
  lastUpdatedTime?: string;
}

interface FuncListProps {
  searchValue?: string;
}

const FuncList = (props: FuncListProps) => {
  const { searchValue } = props;
  const i18n = useI18n();
  const showAddBlock = useAppSelector((state) => state.blockEdit.showAddBlock);
  const addType = useAppSelector((state) => state.blockEdit.addType);
  const appliedLayout = useAppSelector(selectAppliedAddBarLayout);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<FuncIndexItem[]>([]);

  const fetchFuncs = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await $.get<FuncIndexItem[]>("app/func/listFuncs");
      if (resp.isOk) {
        setItems(resp.data || []);
      } else {
        setItems([]);
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!showAddBlock) return;
    if (addType !== "func") return;
    fetchFuncs();
  }, [addType, fetchFuncs, showAddBlock]);

  const filteredItems = useMemo(() => {
    const laidOut = selectVisibleAddBarFunctions(items, appliedLayout);
    const q = trim(searchValue || "").toLowerCase();
    if (!q) return laidOut;
    return laidOut.filter((item) => {
      const name = String(item.funcName || "").toLowerCase();
      const desc = String(item.description || item.funcDesc || "").toLowerCase();
      return name.includes(q) || desc.includes(q);
    });
  }, [appliedLayout, items, searchValue]);

  if (loading) {
    return (
      <div className={classNames(styles.loading)}>
        <Spin />
      </div>
    );
  }

  if (isEmpty(filteredItems)) {
    return (
      <div className={classNames(styles.empty)}>
        <Empty description={i18n.text("common.search.empty")} />
      </div>
    );
  }

  return (
    <div className={classNames(styles.container)}>
      {filteredItems.map((item) => {
        return <FuncListItem key={item.funcId} item={item} />;
      })}
    </div>
  );
};

export default FuncList;
