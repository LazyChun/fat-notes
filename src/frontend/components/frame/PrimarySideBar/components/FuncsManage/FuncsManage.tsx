import React, { useCallback, useEffect, useMemo } from "react";
import styles from "./FuncsManage.less";
import { FuncsFilter, FuncsList, FuncsManageHeader } from "./components";
import type { FuncsFilterValue } from "./components/FuncsFilter/FuncsFilter";
import type { FuncIndexItem } from "./components/FuncsList/FuncsList";
import { trim } from "lodash";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  setFuncsListLoading,
  setFuncsListItems,
  setFuncsFilterValue,
} from "reducers/func/funcSlice";

const FuncsManage = () => {
  const dispatch = useAppDispatch();
  const loading = useAppSelector((state) => state.func.funcsListLoading);
  const items = useAppSelector((state) => state.func.funcsListItems);
  const filterValue = useAppSelector((state) => state.func.funcsFilterValue);

  const setLoading = useCallback(
    (loading: boolean) => {
      dispatch(setFuncsListLoading(loading));
    },
    [dispatch],
  );

  const setItems = useCallback(
    (items: FuncIndexItem[]) => {
      dispatch(setFuncsListItems(items));
    },
    [dispatch],
  );

  const setFilterValue = useCallback(
    (value: FuncsFilterValue) => {
      dispatch(setFuncsFilterValue(value));
    },
    [dispatch],
  );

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
    fetchFuncs();
  }, [fetchFuncs]);

  const tagOptions = useMemo(() => {
    const set = new Set<string>();
    items.forEach((it) => {
      (it.tags || []).forEach((t) => {
        const v = String(t || "").trim();
        if (v) set.add(v);
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = trim(filterValue.searchText).toLowerCase();
    const selectedTags = filterValue.tags.map((t) => String(t || "").trim());

    return items.filter((it) => {
      const name = String(it.funcName || "").toLowerCase();
      const desc = String(it.description || "").toLowerCase();
      const matchText = !q || name.includes(q) || desc.includes(q);

      if (!matchText) return false;
      if (selectedTags.length === 0) return true;

      const itemTags = (it.tags || []).map((t) => String(t || "").trim());
      const itemTagsLower = new Set(itemTags.map((t) => t.toLowerCase()));
      return selectedTags.every((t) => itemTagsLower.has(t.toLowerCase()));
    });
  }, [filterValue.searchText, filterValue.tags, items]);

  return (
    <div className={styles.container}>
      <FuncsManageHeader />
      <div className={styles.content}>
        <FuncsFilter
          value={filterValue}
          tagOptions={tagOptions}
          onChange={setFilterValue}
        />
        <FuncsList
          loading={loading}
          items={filteredItems}
          searchText={filterValue.searchText}
        />
      </div>
    </div>
  );
};

export default FuncsManage;
