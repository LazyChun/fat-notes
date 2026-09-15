import React, { useEffect, useRef, useState } from "react";
import { Button } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { FatForm } from "components";
import { useI18n } from "hooks";
import styles from "./SkillsEditor.less";
import { requests } from "utils";
import AddSkillModal, { FlowMeta } from "./AddSkillModal";
import SkillItem from "./SkillItem";

interface SkillsEditorProps {
  skills: LogicFlow.AgentSkill[];
  onAdd: (skill: Omit<LogicFlow.AgentSkill, "id">) => void;
  onRemove: (skillId: string) => void;
  onUpdate: (skillId: string, patch: Partial<LogicFlow.AgentSkill>) => void;
}

const ensureOk = <T,>(resp: Resp<T>) => {
  if (!resp.isOk) throw new Error(resp.message || "Request failed");
  return resp.data;
};

const SkillsEditor = (props: SkillsEditorProps) => {
  const { skills, onAdd, onRemove } = props;
  const i18n = useI18n();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [flows, setFlows] = useState<FlowMeta[]>([]);
  const [flowsLoading, setFlowsLoading] = useState(false);
  const fetchedFlowsRef = useRef(false);

  const fetchFlows = async () => {
    if (fetchedFlowsRef.current) return;
    if (flowsLoading) return;
    setFlowsLoading(true);
    try {
      const resp = await requests.post<FlowMeta[]>("/app/flow/getFlows", {});
      const items = ensureOk(resp) || [];
      setFlows(items);
      fetchedFlowsRef.current = true;
    } catch (e) {
      console.error(e);
    } finally {
      setFlowsLoading(false);
    }
  };

  useEffect(() => {
    const hasFlowSkill = skills.some((s) => (s.type || "flow") === "flow");
    if (hasFlowSkill) {
      fetchFlows();
    }
  }, [skills]);

  const addLabel = i18n.text("block.flow.node.config.llm.skills.add");
  const label = i18n.text("block.flow.node.config.llm.skills");

  return (
    <FatForm.Item label={label}>
      <div className={styles.container}>
        {skills.map((skill) => (
          <SkillItem
            key={skill.id}
            skill={skill}
            onRemove={onRemove}
            flows={flows}
          />
        ))}
        <Button
          size="small"
          type="dashed"
          icon={<PlusOutlined />}
          onClick={() => setPickerOpen(true)}
        >
          {addLabel}
        </Button>
      </div>
      <AddSkillModal
        open={pickerOpen}
        onCancel={() => setPickerOpen(false)}
        onAdd={onAdd}
        existingSkills={skills}
        flows={flows}
        flowsLoading={flowsLoading}
        onFetchFlows={fetchFlows}
      />
    </FatForm.Item>
  );
};

export default SkillsEditor;
