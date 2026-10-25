import { useCallback, useContext } from "react";
import { action, block } from "utils";
import { BlockType } from "enums";
import { useSafeState } from "ahooks";
import { ActionExecContext, MsgContext, TimeContext } from "contexts";
import { keysIn } from "lodash";
import { useAppDispatch } from "reducers/store";
import { onSwitchScenePage } from "reducers/frame/sceneSlice";

interface UseTriggerBlockActionsProps {
  blockItem: Block.Item;
  inConfig?: boolean;
  dimValues?: Record<string, string>;
}

type TriggerEventLike = {
  stopPropagation?: () => void;
  preventDefault?: () => void;
};

const useTriggerBlockActions = (props: UseTriggerBlockActionsProps) => {
  const { blockItem: item, inConfig, dimValues } = props;
  const { clientId } = useContext(MsgContext);
  const { startTime, endTime } = useContext(TimeContext);
  const actionExec = useContext(ActionExecContext);
  const dispatch = useAppDispatch();
  const [execLoading, setExecLoading] = useSafeState(false);

  const buildParams = useCallback(
    (tDimValues?: Record<string, string>): Action.ActionData => {
      const dimValues = tDimValues || props.dimValues || {};
      let dimensions: Query.FieldDimension[] = [];
      const queryStart = dimValues?.[block.TIME_QUERY_START] || startTime;
      const queryEnd = dimValues?.[block.TIME_QUERY_END] || endTime;
      const queryRelative = dimValues?.[block.TIME_QUERY_RELATIVE];
      if (item.type === BlockType.timeFilter) {
        dimensions = [
          {
            dsColId: "triggerDate",
            name: "triggerDate",
            value: dimValues?.triggerDate || "",
            dsItemId: "",
            dsTableId: "",
            dbColName: "",
          },
        ];
      } else if (item.type === BlockType.variable) {
        const variables = item.options?.variable?.items || [];
        dimensions = variables.map((variable) => ({
          dsColId: variable.id,
          name: variable.label || variable.name || variable.id,
          value: dimValues?.[variable.id] || "",
          operator:
            dimValues?.[`__operator__${variable.id}`] ||
            variable.operator ||
            "equal",
          dsItemId: "",
          dsTableId: "",
          dbColName: "",
        }));
        dimensions.push({
          dsColId: "triggerDate",
          name: "triggerDate",
          value: dimValues?.triggerDate || "",
          dsItemId: "",
          dsTableId: "",
          dbColName: "",
        });
      } else if (item.type === BlockType.filter) {
        const fields = item.options?.filter?.fields || [];
        dimensions = fields.map((field) => ({
          dsColId: field.id,
          name: field.alias || field.name || field.key || field.id,
          value: dimValues?.[field.id] || "",
          operator:
            dimValues?.[`__operator__${field.id}`] ||
            field.operator ||
            field.operators?.[0] ||
            "equal",
          dsItemId: "",
          dsTableId: "",
          dbColName: "",
        }));
        dimensions.push({
          dsColId: "triggerDate",
          name: "triggerDate",
          value: dimValues?.triggerDate || "",
          dsItemId: "",
          dsTableId: "",
          dbColName: "",
        });
      } else if (block.isTriggerBlock(item.type)) {
        dimensions = action
          .getTriggerBlockOutDimensions(item.type, item)
          .map((dim) => {
            const value = dimValues?.[dim] || "";
            return {
              dsColId: dim,
              name: dim,
              value: value,
              dsItemId: "",
              dsTableId: "",
              dbColName: "",
            };
          });
      } else if (
        block.isScriptRelateBlock(item.type) ||
        block.isFlowBlock(item.type)
      ) {
        const dims = keysIn(dimValues);
        dimensions = dims.map((dim) => {
          const value = dimValues?.[dim] || "";
          return {
            dsColId: dim,
            name: dim,
            value: value,
            dsItemId: "",
            dsTableId: "",
            dbColName: "",
          };
        });
      }

      return {
        startTime: queryStart,
        endTime: queryEnd,
        startTimestamp: queryStart,
        endTimestamp: queryEnd,
        relativeTime: queryRelative,
        timeSource: item.type === BlockType.timeFilter ? "timeFilter" : undefined,
        serieId: item.id,
        mValue: 0,
        dValue: undefined,
        mUnit: "",
        xValue: 0,
        dimensions,
      };
    },
    [endTime, item, startTime, dimValues],
  );

  const getExecutableActions = useCallback(
    (trigger: string) => {
      const actions = item.actions || [];
      if (actions.length === 0) return [];
      return actions.filter((a) => {
        if (!a.enable || a.validError) return false;
        if (a.actionId === "drill") return false;
        if (
          !["relate", "filter", "update", "delete", "linkTo", "switchScene"].includes(
            a.actionId,
          )
        ) {
          return false;
        }
        if (a.trigger) return a.trigger === trigger;
        return trigger === "onClick";
      });
    },
    [item.actions],
  );

  const executeAction = useCallback(
    async (a: Block.Action, params: Action.ActionData) => {
      if (a.actionId === "linkTo") {
        const linkUrl = a.link?.url;
        if (!linkUrl) return;
        switch (a.link?.displayWay) {
          case "inBrowser":
            $.open(linkUrl);
            break;
          case "currentPage":
            $.push(linkUrl);
            break;
          case "newPage":
            break;
          case "drawer":
            break;
          case "modal":
            break;
        }
        return;
      }

      if (a.actionId === "switchScene") {
        // 切换场景页面 纯前端行为 直接写入运行时状态
        const payload = a.switchScene;
        if (payload?.sceneBlockId && payload?.boxId) {
          dispatch(
            onSwitchScenePage({
              blockId: payload.sceneBlockId,
              boxId: payload.boxId,
            }),
          );
        }
        return;
      }

      const resp = await $.post("app/action/executeAction", {
        blockId: item.id,
        boardId: item.boardId,
        action: a,
        clientId,
        params,
        boardPath: actionExec?.boardPath,
        renderedBlockIds: actionExec?.renderedBlockIds,
      });
      if (!resp.isOk) {
        $.error(resp.message);
      }
    },
    [
      actionExec?.boardPath,
      actionExec?.renderedBlockIds,
      clientId,
      dispatch,
      item.boardId,
      item.id,
    ],
  );

  const handleTrigger = useCallback(
    async (
      trigger: "onClick" | "onDbClick" | string,
      e?: TriggerEventLike | null,
      tDimValues?: Record<string, string>,
    ) => {
      if (inConfig) return;

      const actions = getExecutableActions(trigger);
      if (actions.length === 0) return;
      if (
        execLoading &&
        item.type !== BlockType.timeFilter &&
        item.type !== BlockType.variable &&
        item.type !== BlockType.clock &&
        !block.isScriptRelateBlock(item.type)
      ) {
        return;
      }

      e?.stopPropagation?.();
      e?.preventDefault?.();

      setExecLoading(true);
      const params = buildParams(tDimValues);
      for (const a of actions) {
        await executeAction(a, params);
      }
      setExecLoading(false);
    },
    [
      buildParams,
      executeAction,
      execLoading,
      getExecutableActions,
      inConfig,
      setExecLoading,
    ],
  );

  return { handleTrigger, execLoading, setExecLoading };
};

export default useTriggerBlockActions;
