/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:39:18
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-15 02:39:40
 */
import { isEmpty, uniqBy } from "lodash";
import { useMemo } from "react";

interface UseFuncsProps {
  query?: Block.Query;
  queries?: Block.Query[];
}

const useFuncs = (props: UseFuncsProps) => {
  const { query, queries } = props;
  const queryList = queries || [query];
  const dimensions = useMemo(() => {
    let dList: Block.FuncLabelPlus[] = [];
    queryList.forEach((q) => {
      if (q && q.type === "query") {
        const funcs = q.dataConfig?.funcs || [];
        let newDimensions: Block.FuncLabelPlus[] = [];
        funcs.forEach((func) => {
          if (func?.dimensionsType !== "none") {
            const dimensionList = (func.dimensions || []).map((d) => {
              return { ...d, queryId: q.id };
            });
            if (!isEmpty(dimensionList)) {
              newDimensions = newDimensions.concat(dimensionList);
            }
          }
        });
        dList = dList.concat(newDimensions);
      }
    });
    return uniqBy(dList, "dsColumnId");
  }, [query]);
  return { dimensions };
};

export default useFuncs;
