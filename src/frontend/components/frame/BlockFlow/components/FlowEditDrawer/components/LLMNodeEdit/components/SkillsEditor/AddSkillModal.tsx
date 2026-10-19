import React, { useEffect, useMemo, useState } from "react";
import { Empty, Input, List, message, Modal, Spin, Tabs, Tag } from "antd";
import { useI18n } from "hooks";
import styles from "./SkillsEditor.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchAiConf } from "reducers/settings/aiSlice";

export type SkillType = "flow" | "knowledgeBase" | "tool" | "code" | "memory";

interface PickItem {
  id: string;
  name: string;
  description?: string;
  tags?: string[];
  categoryKeys: string[];
  meta?: string;
}

export interface FlowMeta {
  id: string;
  name?: string;
  description?: string;
  boardId?: string;
  blockId?: string;
}

interface AddSkillModalProps {
  open: boolean;
  onCancel: () => void;
  onAdd: (skill: { type: SkillType; objId: string }) => void;
  existingSkills: LogicFlow.AgentSkill[];
  flows: FlowMeta[];
  flowsLoading: boolean;
  onFetchFlows: () => void;
}

const AddSkillModal: React.FC<AddSkillModalProps> = (props) => {
  const {
    open,
    onCancel,
    onAdd,
    existingSkills,
    flows,
    flowsLoading,
    onFetchFlows,
  } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const {
    mcpTools,
    knowledgeBases,
    memories,
    skills: codeSkills,
    loading,
  } = useAppSelector((state) => state.ai);

  const [activeType, setActiveType] = useState<SkillType>("tool");
  const [searchText, setSearchText] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string>("");

  useEffect(() => {
    if (open) {
      dispatch(fetchAiConf());
    }
  }, [dispatch, open]);

  useEffect(() => {
    if (open && activeType === "flow") {
      onFetchFlows();
    }
  }, [activeType, open, onFetchFlows]);

  // Reset state when closed
  useEffect(() => {
    if (!open) {
      setSearchText("");
      setCategory("all");
      setSelectedId("");
      setActiveType("tool");
    }
  }, [open]);

  const pickItems: PickItem[] = useMemo(() => {
    if (activeType === "tool") {
      return (mcpTools || [])
        .filter((t) => t.enable !== false)
        .map((t) => {
          const tags = Array.isArray(t.tags) ? t.tags.filter(Boolean) : [];
          const categoryKeys = tags.length > 0 ? tags : ["uncategorized"];
          return {
            id: t.id,
            name: t.name || t.id,
            description: t.description,
            tags,
            categoryKeys,
            meta: t.type || undefined,
          };
        });
    }
    if (activeType === "knowledgeBase") {
      return (knowledgeBases || []).map((kb) => {
        const tags = Array.isArray(kb.tags) ? kb.tags.filter(Boolean) : [];
        const categoryKeys = tags.length > 0 ? tags : ["uncategorized"];
        return {
          id: kb.id,
          name: kb.name || kb.id,
          description: kb.description,
          tags,
          categoryKeys,
        };
      });
    }
    if (activeType === "code") {
      return (codeSkills || [])
        .filter((s) => s.enable !== false)
        .map((s) => {
          const tags = Array.isArray(s.tags) ? s.tags.filter(Boolean) : [];
          const categoryKeys = tags.length > 0 ? tags : ["uncategorized"];
          return {
            id: s.id,
            name: s.name || s.id,
            description: s.description,
            tags,
            categoryKeys,
          };
        });
    }
    if (activeType === "memory") {
      return (memories || []).map((m) => {
        const cat =
          (m.type || "").trim() ||
          (m.storageType || "").trim() ||
          "uncategorized";
        const meta = [m.type, m.storageType].filter(Boolean).join(" / ");
        return {
          id: m.id,
          name: m.name || m.id,
          description: m.description,
          categoryKeys: [cat],
          meta: meta || undefined,
        };
      });
    }
    return (flows || []).map((f) => {
      const cat = (f.boardId || "").trim() || "uncategorized";
      return {
        id: f.id,
        name: f.name || f.description || f.id,
        description: f.description,
        categoryKeys: [cat],
        meta: f.boardId || undefined,
      };
    });
  }, [activeType, codeSkills, flows, knowledgeBases, mcpTools, memories]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    pickItems.forEach((it) => {
      it.categoryKeys.forEach((k) => set.add(k));
    });
    const rest = Array.from(set)
      .filter((k) => k !== "uncategorized")
      .sort((a, b) => a.localeCompare(b));
    const hasUnc = set.has("uncategorized");
    const allLabel = i18n.text("block.flow.node.config.llm.skills.pick.all");
    const uncategorizedLabel = i18n.text(
      "block.flow.node.config.llm.skills.pick.uncategorized",
    );
    return [
      { label: allLabel, value: "all" },
      ...(hasUnc ? [{ label: uncategorizedLabel, value: "uncategorized" }] : []),
      ...rest.map((k) => ({ label: k, value: k })),
    ];
  }, [pickItems, i18n]);

  const filteredItems = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return pickItems.filter((it) => {
      if (category !== "all" && !it.categoryKeys.includes(category)) {
        return false;
      }
      if (!q) return true;
      const hay = [
        it.id,
        it.name,
        it.description || "",
        ...(it.tags || []),
        it.meta || "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [category, pickItems, searchText]);

  const confirmPick = () => {
    if (!selectedId) return;
    const exists = existingSkills.some(
      (s) => (s.type || "flow") === activeType && s.objId === selectedId,
    );
    if (exists) {
      message.warning(i18n.text("block.flow.node.config.llm.skills.pick.dup"));
      return;
    }
    onAdd({ type: activeType, objId: selectedId });
    onCancel();
  };

  return (
    <Modal
      open={open}
      width={960}
      title={i18n.text("block.flow.node.config.llm.skills.pick.title")}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      okButtonProps={{ disabled: !selectedId }}
      onOk={confirmPick}
      onCancel={onCancel}
      destroyOnHidden={true}
    >
      <Tabs
        activeKey={activeType}
        items={[
          {
            key: "tool",
            label: i18n.text("block.flow.node.config.llm.skills.type.tool"),
          },
          {
            key: "code",
            label: i18n.text("block.flow.node.config.llm.skills.type.code"),
          },
          {
            key: "flow",
            label: i18n.text("block.flow.node.config.llm.skills.type.flow"),
          },
          {
            key: "knowledgeBase",
            label: i18n.text(
              "block.flow.node.config.llm.skills.type.knowledgeBase",
            ),
          },
          {
            key: "memory",
            label: i18n.text("block.flow.node.config.llm.skills.type.memory"),
          },
        ]}
        onChange={(key) => {
          setActiveType(key as SkillType);
          setSearchText("");
          setCategory("all");
          setSelectedId("");
        }}
      />
      <div className={styles.modalContent}>
        <div className={styles.sidebar}>
          <Input
            value={searchText}
            placeholder={i18n.text("common.search.placeholder")}
            allowClear={true}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <div className={styles.categoryList}>
            <List
              size="small"
              dataSource={categoryOptions}
              renderItem={(c) => {
                const isActive = c.value === category;
                return (
                  <div
                    className={`${styles.categoryItem} ${
                      isActive ? styles.active : ""
                    }`}
                    onClick={() => setCategory(c.value)}
                  >
                    {c.label}
                  </div>
                );
              }}
            />
          </div>
        </div>
        <div className={styles.listContent}>
          <Spin spinning={activeType === "flow" ? flowsLoading : !!loading}>
            {filteredItems.length === 0 ? (
              <div style={{ paddingTop: 80 }}>
                <Empty description={i18n.text("common.search.empty")} />
              </div>
            ) : (
              <List
                dataSource={filteredItems}
                style={{ height: 520, overflow: "auto", paddingRight: 4 }}
                renderItem={(it) => {
                  const selected = it.id === selectedId;
                  return (
                    <div
                      className={`${styles.listItem} ${
                        selected ? styles.selected : ""
                      }`}
                      onClick={() => setSelectedId(it.id)}
                      onDoubleClick={() => {
                        const exists = existingSkills.some(
                          (s) =>
                            (s.type || "flow") === activeType &&
                            s.objId === it.id,
                        );
                        if (exists) {
                          message.warning(
                            i18n.text(
                              "block.flow.node.config.llm.skills.pick.dup",
                            ),
                          );
                          return;
                        }
                        setSelectedId(it.id);
                        onAdd({ type: activeType, objId: it.id });
                        onCancel();
                      }}
                    >
                      <div style={{ width: "100%" }}>
                        <div className={styles.listItemHeader}>
                          <div className={styles.listItemName}>{it.name}</div>
                          <div className={styles.listItemMeta}>
                            {it.meta || it.id}
                          </div>
                        </div>
                        {it.description ? (
                          <div className={styles.listItemDesc}>
                            {it.description}
                          </div>
                        ) : null}
                        {it.tags && it.tags.length > 0 ? (
                          <div className={styles.tags}>
                            {it.tags.slice(0, 10).map((t) => (
                              <Tag key={`${it.id}:${t}`}>{t}</Tag>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                }}
              />
            )}
          </Spin>
        </div>
      </div>
    </Modal>
  );
};

export default AddSkillModal;
