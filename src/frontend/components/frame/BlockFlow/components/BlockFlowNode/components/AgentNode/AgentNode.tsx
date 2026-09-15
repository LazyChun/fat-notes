import React, { useEffect, useMemo, useRef } from "react";
import styles from "./AgentNode.less";
import { InputTags, OutputTags } from "../base";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import { fetchAiConf } from "reducers/settings/aiSlice";

interface AgentNodeProps {
  node?: LogicFlow.AgentNode;
}

const AgentNode = (props: AgentNodeProps) => {
  const { node } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { models, knowledgeBases, mcpTools, agentStrategies, skills, loading } =
    useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);

  useEffect(() => {
    if (models.length > 0 || loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [dispatch, models.length, loading]);

  const modelName = useMemo(() => {
    const id = node?.modelId;
    if (!id) return "-";
    const m = models.find((x) => x.id === id);
    return m ? m.name : id;
  }, [models, node?.modelId]);

  const strategyName = useMemo(() => {
    const id = node?.agentId;
    if (!id) return "-";
    const s = agentStrategies.find((x) => x.id === id);
    return s ? s.name : id;
  }, [agentStrategies, node?.agentId]);

  const skillNames = useMemo(() => {
    const list = node?.skills || [];
    if (!list.length) return "-";

    return list
      .map((s) => {
        const type = s.type || "flow";
        let name = s.objId;
        if (type === "tool") {
          const t = mcpTools.find((x) => x.id === s.objId);
          if (t) name = t.name || t.id;
        } else if (type === "knowledgeBase") {
          const k = knowledgeBases.find((x) => x.id === s.objId);
          if (k) name = k.name || k.id;
        } else if (type === "flow") {
          // flow skills might be local or need another lookup,
          // but for now we use objId or look in 'skills' list if that's where they are
          // The 'skills' in redux state seem to be AI.Skill, which might be flow skills.
          const sk = skills.find((x) => x.id === s.objId);
          if (sk) name = sk.name || sk.id;
        }
        return name;
      })
      .filter((x) => String(x || "").trim().length > 0)
      .join(", ");
  }, [node?.skills, mcpTools, knowledgeBases, skills]);

  const modelNameTitle = useMemo(() => {
    return modelName === "-" ? "" : modelName;
  }, [modelName]);

  const strategyNameTitle = useMemo(() => {
    return strategyName === "-" ? "" : strategyName;
  }, [strategyName]);

  const skillNamesTitle = useMemo(() => {
    return skillNames === "-" ? "" : skillNames;
  }, [skillNames]);

  const getValueClass = (val: string) => {
    return val === "-" ? `${styles.value} ${styles.valueEmpty}` : styles.value;
  };

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <span className={styles.label}>
          {i18n.text("block.flow.node.config.agent.model")}
        </span>
        <span className={getValueClass(modelName)} title={modelNameTitle}>
          {modelName}
        </span>
      </div>

      <InputTags inParams={node?.inParams} />
      <OutputTags outParams={node?.outParams} />
    </div>
  );
};

export default AgentNode;
