/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:15:04
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:15:04
 */
import { useAppSelector } from "reducers/store";
import { useDbs } from "hooks";

interface UseQueryUnitProps {
  queryFormats: Block.QueryFormat[];
}

const useQueryUnit = (props: UseQueryUnitProps) => {
  const { queryFormats } = props;
  const { unitLines, units } = useAppSelector((state) => state.unit);
  const { getMetricDsCol } = useDbs();
  const getQueryUnit = (query: Block.Query) => {
    const qFormat = queryFormats.find((f) => f.queryId === query.id);
    const metricDsCol = getMetricDsCol(query);
    const unit = qFormat?.customUnit || metricDsCol?.unit;
    return unit;
  };
  const getQueryUnitGroup = (query: Block.Query) => {
    const qFormat = queryFormats.find((f) => f.queryId === query.id);
    const metricDsCol = getMetricDsCol(query);
    const unitId = qFormat?.customUnit || metricDsCol?.unit;
    const unitItem = units.find((u) => u.id === unitId);
    const unitLine = unitLines.find((l) => l.category === unitItem?.category);
    return unitLine?.units || [];
  };
  return { getQueryUnit, getQueryUnitGroup };
};

export default useQueryUnit;
