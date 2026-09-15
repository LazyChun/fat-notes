import React, { useMemo } from "react";
import { Button, Tooltip } from "antd";
import {
  DeleteOutlined,
  ToolOutlined,
  CodeOutlined,
  PartitionOutlined,
  ReadOutlined,
  SaveOutlined,
  QuestionCircleOutlined,
} from "@ant-design/icons";
import { useAppSelector } from "reducers/store";
import styles from "./SkillsEditor.less";
import { FlowMeta, SkillType } from "./AddSkillModal";

interface SkillItemProps {
  skill: LogicFlow.AgentSkill;
  onRemove: (id: string) => void;
  flows: FlowMeta[];
}

const SkillItem: React.FC<SkillItemProps> = ({ skill, onRemove, flows }) => {
  const {
    mcpTools,
    knowledgeBases,
    memories,
    skills: codeSkills,
  } = useAppSelector((state) => state.ai);

  const type = (skill.type || "flow") as SkillType;

  const info = useMemo(() => {
    let name = skill.objId;
    let description = "";
    let metaStr = "";

    if (type === "tool") {
      const t = mcpTools?.find((x) => x.id === skill.objId);
      if (t) {
        name = t.name || t.id;
        description = t.description || "";
        metaStr = t.type || "";
      }
    } else if (type === "knowledgeBase") {
      const kb = knowledgeBases?.find((x) => x.id === skill.objId);
      if (kb) {
        name = kb.name || kb.id;
        description = kb.description || "";
      }
    } else if (type === "code") {
      const c = codeSkills?.find((x) => x.id === skill.objId);
      if (c) {
        name = c.name || c.id;
        description = c.description || "";
      }
    } else if (type === "memory") {
      const m = memories?.find((x) => x.id === skill.objId);
      if (m) {
        name = m.name || m.id;
        description = m.description || "";
        metaStr = [m.type, m.storageType].filter(Boolean).join(" / ");
      }
    } else if (type === "flow") {
      const f = flows?.find((x) => x.id === skill.objId);
      if (f) {
        name = f.name || f.description || f.id;
        description = f.description || "";
        metaStr = f.boardId || "";
      }
    }

    return { name, description, metaStr };
  }, [
    type,
    skill.objId,
    mcpTools,
    knowledgeBases,
    memories,
    codeSkills,
    flows,
  ]);

  const Icon = useMemo(() => {
    switch (type) {
      case "tool":
        return ToolOutlined;
      case "code":
        return CodeOutlined;
      case "flow":
        return PartitionOutlined;
      case "knowledgeBase":
        return ReadOutlined;
      case "memory":
        return SaveOutlined;
      default:
        return QuestionCircleOutlined;
    }
  }, [type]);

  return (
    <div className={styles.skillItem}>
      <div className={styles.skillIcon}>
        <Icon />
      </div>
      <div className={styles.skillInfo}>
        <div className={styles.skillHeader}>
          <div className={styles.skillName} title={info.name}>
            {info.name}
          </div>
          {info.metaStr && (
            <div className={styles.skillTag}>{info.metaStr}</div>
          )}
        </div>
        {info.description && (
          <div className={styles.skillDesc} title={info.description}>
            {info.description}
          </div>
        )}
      </div>
      <Button
        size="small"
        type="text"
        className={styles.removeBtn}
        icon={<DeleteOutlined />}
        onClick={() => onRemove(skill.id)}
      />
    </div>
  );
};

export default SkillItem;
