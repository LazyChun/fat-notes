import { groupBy, head, isEmpty, isEqual, keysIn, uniq } from "lodash";
import { useMemo } from "react";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { useDbs, useI18n } from "hooks";
import { onRemoveToEventItems } from "reducers/frame/eventSlice";
import { filter as filterUtils, block } from "utils";

interface UseBlockEventsProps {
  bConfig: Block.Item;
}

const eventLineValue = (
  item: EventAction.EventItem,
  outDimension?: string,
) => {
  if (!outDimension) {
    return "";
  }
  if (outDimension === "[value]") {
    return String(item?.params?.dValue ?? item?.params?.mValue ?? "").trim();
  }
  const dimension = item?.params?.dimensions?.find(
    (d) => d.dsColId === outDimension,
  );
  return String(dimension?.value ?? "").trim();
};

// 组件事件hooks
const useBlockEvents = (props: UseBlockEventsProps) => {
  const { bConfig } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { getDsColByDsColumnId } = useDbs();
  const queries = bConfig.reqParams?.queries || [];
  const eItems = useAppSelector(
    (state) =>
      state.eventAction.actionsStorage?.[bConfig.boardId]?.filter((item) => {
        return (
          item.boardId === bConfig.boardId &&
          (item.fromBlockId === bConfig.id || item.toBlockId === bConfig.id)
        );
      }) || [],
    isEqual,
  );

  const [toEItems, fromEItems, drillEItems] = useMemo(() => {
    const to = eItems.filter(
      (e) =>
        e.toBlockId === bConfig.id &&
        (e.type === "relate" || e.type === "filter"),
    );
    const from = eItems.filter(
      (e) =>
        e.fromBlockId === bConfig.id &&
        (e.type === "relate" || e.type === "filter"),
    );
    const drill = eItems.filter(
      (e) => e.fromBlockId === bConfig.id && e.type === "drill",
    );
    return [to, from, drill];
  }, [eItems, bConfig.id]);

  const [toTags, fromTags] = useMemo(() => {
    const tTags = toEItems.map((item) => {
      const lines = item.pipeLines || [];

      const displayText = lines
        .map((line) => {
          const inConfig = line.in;
          const outConfig = line.out;
          if (!eventLineValue(item, outConfig?.dimension)) {
            return "";
          }
          const query = queries.find((q) => q.id === inConfig.queryId);
          let name = "";
          if (inConfig) {
            if (inConfig.dimension === "[value]") {
              name = name + i18n.text("action.relate.line.metricValue");
            } else {
              const dsCol = getDsColByDsColumnId(query, inConfig.dimension);
              if (block.isChartBlock(bConfig.type)) {
                name = name + dsCol?.name;
              } else {
                name = name + inConfig.dimension;
              }
            }
            const outDimension = item?.params?.dimensions?.find(
              (d) => d.dsColId === outConfig.dimension,
            );
            name =
              name +
              filterUtils.getSignByType(
                outDimension?.operator || inConfig.operator,
              );
          }
          if (outConfig.dimension === "[value]") {
            name = name + item?.params?.dValue;
          } else {
            const dimension = item?.params?.dimensions?.find(
              (d) => d.dsColId === outConfig.dimension,
            );
            name = name + dimension?.value;
          }
          return name;
        })
        .filter((name) => !!name)
        .join(",");
      return {
        id: item.id,
        name: displayText,
      };
    }).filter((tag) => !!tag.name);
    const fromEItemsGorup = groupBy(fromEItems, (item) => item.actionId);
    const fTags = keysIn(fromEItemsGorup).map((actionId) => {
      const fromGroup = fromEItemsGorup[actionId] || [];
      const toTags = fromGroup.map((item) => {
        const lines = item.pipeLines || [];
        const displayText = lines
          .map((line) => {
            const inConfig = line.in;
            const outConfig = line.out;
            if (
              !inConfig ||
              !outConfig ||
              !eventLineValue(item, outConfig.dimension)
            ) {
              return "";
            }
            let name = "";
            if (outConfig.dimension === "[value]") {
              name = name + i18n.text("action.relate.line.metricValue");
            } else {
              const dimension = item?.params?.dimensions?.find(
                (d) => d.dsColId === outConfig.dimension,
              );
              name = name + dimension?.name;
            }
            const outDimension = item?.params?.dimensions?.find(
              (d) => d.dsColId === outConfig.dimension,
            );
            name =
              name +
              filterUtils.getSignByType(
                outDimension?.operator || inConfig.operator,
              );
            if (outConfig.dimension === "[value]") {
              name = name + item?.params?.dValue;
            } else {
              const dimension = item?.params?.dimensions?.find(
                (d) => d.dsColId === outConfig.dimension,
              );
              name = name + dimension?.value;
            }
            return name;
          })
          .filter((name) => !!name)
          .join(",");
        return {
          id: item.id,
          name: displayText,
        };
      }).filter((tag) => !!tag.name);
      return {
        id: actionId + "_fromTag",
        name: uniq(toTags.map((t) => t.name)).join(", "),
        toEIds: toTags.map((t) => t.id),
      };
    }).filter((tag) => !!tag.name);
    return [tTags, fTags];
  }, [toEItems, fromEItems, drillEItems]);

  // 删除事件单项
  const onRemoveEventItems = (ids: string[]) => {
    dispatch(onRemoveToEventItems({ boardId: bConfig.boardId, eventIds: ids }));
  };

  return {
    hasEvents: !isEmpty(eItems),
    toEItems,
    fromEItems,
    drillEItem: head(drillEItems),
    toTags,
    fromTags,
    eventItems: eItems,
    onRemoveEventItems,
  };
};

export default useBlockEvents;
