import { useEffect } from "react";
import { useSafeState } from "ahooks";

export interface DistinctQuery {
  dbId?: string;
  dbTableId?: string;
  column?: string;
}

const cache = new Map<string, string[]>();
const inflight = new Map<string, Promise<string[]>>();

const cacheKey = (query: DistinctQuery) => {
  if (!query.dbId || !query.dbTableId || !query.column) {
    return "";
  }
  return `${query.dbId}\n${query.dbTableId}\n${query.column}`;
};

const loadDistinctValues = (query: DistinctQuery) => {
  const key = cacheKey(query);
  if (!key) {
    return Promise.resolve([]);
  }
  const cached = cache.get(key);
  if (cached) {
    return Promise.resolve(cached);
  }
  const pending = inflight.get(key);
  if (pending) {
    return pending;
  }
  const task = $.post<string[]>("app/db/queryDistinctValues", {
    dbId: query.dbId,
    dbTableId: query.dbTableId,
    column: query.column,
  })
    .then((resp) => {
      const list = resp.isOk && Array.isArray(resp.data) ? resp.data : [];
      if (resp.isOk) {
        cache.set(key, list);
      }
      return list;
    })
    .catch((): string[] => [])
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, task);
  return task;
};

const useDistinctValues = (query?: DistinctQuery) => {
  const key = cacheKey(query || {});
  const [values, setValues] = useSafeState<string[]>(() =>
    key && cache.has(key) ? cache.get(key) || [] : [],
  );
  const [loading, setLoading] = useSafeState(false);

  useEffect(() => {
    if (!key || !query) {
      setValues([]);
      setLoading(false);
      return;
    }
    if (cache.has(key)) {
      setValues(cache.get(key) || []);
      setLoading(false);
      return;
    }
    let alive = true;
    setValues([]);
    setLoading(true);
    loadDistinctValues(query).then((list) => {
      if (alive) {
        setValues(list);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [key]);

  return { values, loading };
};

export default useDistinctValues;
