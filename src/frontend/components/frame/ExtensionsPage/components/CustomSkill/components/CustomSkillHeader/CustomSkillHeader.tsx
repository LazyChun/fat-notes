import React from "react";
import styles from "./CustomSkillHeader.less";
import classnames from "classnames";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { message } from "antd";
import { useState } from "react";
import SkillActiveSwitch from "../SkillActiveSwitch/SkillActiveSwitch";

interface CustomSkillHeaderProps {
  skillId: string;
  skillName: string;
}

const CustomSkillHeader: React.FC<CustomSkillHeaderProps> = (props) => {
  const { skillId, skillName } = props;
  const [building, setBuilding] = useState(false);

  const handleBuild = async () => {
    if (building) return;
    setBuilding(true);
    try {
      const resp = await $.post<{ success: boolean; active: boolean }>(
        "app/extension/buildSkill",
        {
          skillId: skillId,
        },
      );
      if (!resp.isOk) {
        message.error(resp.message || "构建失败");
        return;
      }
      message.success("构建成功");
      window.dispatchEvent(
        new CustomEvent("skill-built", { detail: { skillId } }),
      );
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "构建失败";
      message.error(errorMessage);
    } finally {
      setBuilding(false);
    }
  };

  return (
    <div className={classnames(styles.header)}>
      <div className={styles.left}>
        <div className={styles.title}>{skillName || "Skill"}</div>
      </div>
      <div className={styles.right}>
        <SkillActiveSwitch skillId={skillId} />
        <Tip placement={"bottom"} hideArrow text={"构建Skill"}>
          <Icon
            onClick={handleBuild}
            size={16}
            button
            type={IconType.TOOLS}
            className={building ? "animate-spin" : ""}
          />
        </Tip>
      </div>
    </div>
  );
};

export default CustomSkillHeader;
