/*
 * 告警变量定义 — 供变量值选择面板（VarCustomPanel）与变量引用按钮
 * （VarRefButton）共用。
 *
 * 仅当 flow 被标记为告警流程（flow.varContext === "alarm"，由
 * fat-monitor 触发行为的 FlowConfigEditor 标记）时，变量值选择面板
 * 才会展示“告警变量”分类。
 *
 * 变量的 paramId 与 fat-monitor 后端 actionExecutionService 构造的
 * 告警上下文 key 一一对应；执行时由宿主引擎按 varType === "alarm"
 * 从 FLOW 作用域（即 flow inputs）中解析。
 */

// 告警变量分类 id / varType
export const ALARM_VAR_TYPE = "alarm";

// 告警变量 paramId -> i18n key / 数据类型
const ALARM_VAR_DEFS: { paramId: string; i18nKey: string; dataType: string }[] =
  [
    { paramId: "title", i18nKey: "common.var.alarm.title", dataType: "string" },
    {
      paramId: "message",
      i18nKey: "common.var.alarm.message",
      dataType: "string",
    },
    {
      paramId: "severity",
      i18nKey: "common.var.alarm.severity",
      dataType: "string",
    },
    {
      paramId: "metric",
      i18nKey: "common.var.alarm.metric",
      dataType: "number",
    },
    {
      paramId: "threshold",
      i18nKey: "common.var.alarm.threshold",
      dataType: "number",
    },
    {
      paramId: "operator",
      i18nKey: "common.var.alarm.operator",
      dataType: "string",
    },
    {
      paramId: "ruleName",
      i18nKey: "common.var.alarm.ruleName",
      dataType: "string",
    },
    {
      paramId: "value",
      i18nKey: "common.var.alarm.value",
      dataType: "object",
    },
    {
      paramId: "detectedAt",
      i18nKey: "common.var.alarm.detectedAt",
      dataType: "string",
    },
    {
      paramId: "alertId",
      i18nKey: "common.var.alarm.alertId",
      dataType: "string",
    },
  ];

interface AlarmI18n {
  text: (key: string) => string;
}

// 获取告警变量列表（变量值选择面板使用）
export const getAlarmVars = (i18n: AlarmI18n): LogicFlow.OutParam[] => {
  return ALARM_VAR_DEFS.map((def) => ({
    id: def.paramId,
    name: i18n.text(def.i18nKey),
    dataType: def.dataType,
  }));
};

// 获取单个告警变量的展示名（变量引用按钮使用）
export const getAlarmVarName = (
  i18n: AlarmI18n,
  paramId: string,
): string | undefined => {
  const def = ALARM_VAR_DEFS.find((item) => item.paramId === paramId);
  return def ? i18n.text(def.i18nKey) : undefined;
};
