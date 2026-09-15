import React, { Key, useEffect, useMemo, useRef, useState } from "react";
import styles from "./SkillFileTree.less";
import { Input, message } from "antd";
import {
  CodeOutlined,
  FileMarkdownOutlined,
  FileOutlined,
  FolderOutlined,
  FolderAddOutlined,
} from "@ant-design/icons";
import { RightMenu, Icon, Tip, PrimaryCollapse, LevelTree } from "components";
import type { EventDataNode } from "antd/es/tree";
import { useI18n } from "hooks";
import { IconType } from "enums";
import classNames from "classnames";
import type { InputRef } from "antd";
import {
  CHAT_INPUT_ADD_REF_EVENT,
  type ChatRef,
} from "@/components/frame/FatAgentChat/types";

export type SkillTreeNode = {
  id: string;
  key: string;
  name: string;
  title?: React.ReactNode;
  isDir: boolean;
  relPath: string;
  children?: SkillTreeNode[];
};

type TreeSelectInfo = {
  event: "select";
  selected: boolean;
  node: EventDataNode<SkillTreeNode>;
  selectedNodes: SkillTreeNode[];
  nativeEvent: MouseEvent;
};

interface SkillFileTreeProps {
  skillId?: string;
  skillName?: string;
  treeData: SkillTreeNode[];
  selectedKeys: string[];
  onSelect: (relPath: string, isDir: boolean) => void;
  onCreateFile: (parentRelDir: string, name: string) => Promise<void>;
  onCreateDir: (parentRelDir: string, name: string) => Promise<void>;
  onRename: (relPath: string, newName: string, isDir: boolean) => Promise<void>;
  onRefresh?: () => void;
}

const InlineInput = ({
  defaultValue,
  onSave,
  onCancel,
}: {
  defaultValue: string;
  onSave: (value: string) => void;
  onCancel: () => void;
}) => {
  const [value, setValue] = useState(defaultValue);
  const inputRef = useRef<InputRef>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSave = () => {
    const v = value.trim();
    if (v) {
      onSave(v);
    } else {
      onCancel();
    }
  };

  return (
    <Input
      ref={inputRef}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      size="small"
      style={{ padding: "0 4px", height: "22px", fontSize: "13px" }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleSave();
        } else if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      }}
      onBlur={handleSave}
      onClick={(e) => e.stopPropagation()}
    />
  );
};

const SkillFileTree: React.FC<SkillFileTreeProps> = (props) => {
  const {
    skillId,
    skillName,
    treeData,
    selectedKeys,
    onSelect,
    onCreateFile,
    onCreateDir,
    onRename,
    onRefresh,
  } = props;
  const i18n = useI18n();
  const [editingNode, setEditingNode] = useState<{
    key: string;
    type: "rename" | "newFile" | "newDir";
    parentRelDir?: string;
    defaultValue?: string;
  } | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<Key[]>([]);

  const dirKeys = useMemo(() => {
    const keys: string[] = [];
    const walk = (nodes: SkillTreeNode[]) => {
      nodes.forEach((node) => {
        if (node.isDir && node.relPath) {
          keys.push(node.relPath);
        }
        if (node.children?.length) {
          walk(node.children);
        }
      });
    };
    walk(treeData);
    return keys;
  }, [treeData]);

  useEffect(() => {
    setExpandedKeys((prev) => {
      if (!prev.length) {
        return dirKeys;
      }
      const valid = prev.filter((key) => dirKeys.includes(String(key)));
      return valid;
    });
  }, [dirKeys]);

  const ensureExpanded = (relPath: string) => {
    if (!relPath) return;
    setExpandedKeys((prev) => {
      if (prev.includes(relPath)) return prev;
      return [...prev, relPath];
    });
  };

  const handleCreateFile = (parentRelDir: string) => {
    ensureExpanded(parentRelDir);
    setEditingNode({
      key: `new-file-${Date.now()}`,
      type: "newFile",
      parentRelDir,
      defaultValue: "",
    });
  };

  const handleCreateDir = (parentRelDir: string) => {
    ensureExpanded(parentRelDir);
    setEditingNode({
      key: `new-dir-${Date.now()}`,
      type: "newDir",
      parentRelDir,
      defaultValue: "",
    });
  };

  const handleRename = (
    relPath: string,
    isDir: boolean,
    defaultName?: string | null,
  ) => {
    if (!relPath) return;
    const currentName = defaultName || relPath.split("/").pop() || relPath;
    setEditingNode({
      key: relPath,
      type: "rename",
      defaultValue: currentName,
    });
  };

  // Dispatch a chip-insertion event for this skill file.
  const handleAddToChat = (node: SkillTreeNode) => {
    if (!node.relPath || node.isDir) return;
    const ref: ChatRef = {
      id: `skillFile:${skillId || ""}:${node.relPath}`,
      type: "skillFile",
      label: node.name || node.relPath,
      skillId,
      relPath: node.relPath,
    };
    window.dispatchEvent(
      new CustomEvent(CHAT_INPUT_ADD_REF_EVENT, { detail: ref }),
    );
  };

  const handleSaveEdit = async (value: string) => {
    if (!editingNode) return;

    try {
      if (editingNode.type === "newFile") {
        await onCreateFile(editingNode.parentRelDir || "", value);
      } else if (editingNode.type === "newDir") {
        await onCreateDir(editingNode.parentRelDir || "", value);
      } else if (editingNode.type === "rename") {
        const isDir = treeData.some(function check(
          node: SkillTreeNode,
        ): boolean {
          if (node.relPath === editingNode.key) return node.isDir;
          if (node.children) return node.children.some(check);
          return false;
        });
        await onRename(editingNode.key, value, isDir);
      }
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    } finally {
      setEditingNode(null);
    }
  };

  // 在树数据中插入正在新建的节点
  const enhancedTreeData = useMemo(() => {
    if (!editingNode || editingNode.type === "rename") return treeData;

    const newNode: SkillTreeNode = {
      id: editingNode.key,
      key: editingNode.key,
      name: "",
      isDir: editingNode.type === "newDir",
      relPath: editingNode.key,
    };

    if (!editingNode.parentRelDir) {
      return [newNode, ...treeData];
    }

    const insertIntoChildren = (nodes: SkillTreeNode[]): SkillTreeNode[] => {
      return nodes.map((node) => {
        if (node.relPath === editingNode.parentRelDir) {
          return {
            ...node,
            children: [newNode, ...(node.children || [])],
          };
        }
        if (node.children) {
          return {
            ...node,
            children: insertIntoChildren(node.children),
          };
        }
        return node;
      });
    };

    return insertIntoChildren(treeData);
  }, [treeData, editingNode]);

  const onTreeSelect = (_keys: Key[], info: TreeSelectInfo) => {
    const node = info?.node as unknown as SkillTreeNode | undefined;
    if (!node) return;
    const clickTarget = info.nativeEvent.target as HTMLElement | null;
    const isSwitcherClick = Boolean(clickTarget?.closest(".ant-tree-switcher"));
    if (node.isDir && node.relPath && !isSwitcherClick) {
      setExpandedKeys((prev) => {
        if (prev.includes(node.relPath)) {
          return prev.filter((key) => String(key) !== node.relPath);
        }
        return [...prev, node.relPath];
      });
    }
    if (
      editingNode &&
      node.key === editingNode.key &&
      editingNode.type !== "rename"
    ) {
      return;
    }
    onSelect(node.relPath, Boolean(node.isDir));
  };

  const buildNodeTitle = (node: SkillTreeNode): React.ReactNode => {
    const isRenameEditing =
      editingNode?.type === "rename" && editingNode.key === node.relPath;
    if (isRenameEditing) {
      return (
        <InlineInput
          defaultValue={editingNode.defaultValue || ""}
          onSave={handleSaveEdit}
          onCancel={() => setEditingNode(null)}
        />
      );
    }

    const isNewEditing =
      editingNode &&
      editingNode.type !== "rename" &&
      editingNode.key === node.key;
    if (isNewEditing) {
      return (
        <span className={classNames(styles.treeTitle, "skillTreeNode")}>
          <span className={styles.treeIcon}>
            {editingNode.type === "newDir" ? (
              <FolderOutlined />
            ) : (
              <FileOutlined />
            )}
          </span>
          <InlineInput
            defaultValue=""
            onSave={handleSaveEdit}
            onCancel={() => setEditingNode(null)}
          />
        </span>
      );
    }

    const parentDir = node.relPath.includes("/")
      ? node.relPath.slice(0, node.relPath.lastIndexOf("/"))
      : "";
    const createBaseDir = node.isDir ? node.relPath : parentDir;
    const icon = (() => {
      if (node.isDir) return <FolderOutlined />;
      const dot = node.relPath.lastIndexOf(".");
      const ext = dot >= 0 ? node.relPath.slice(dot + 1).toLowerCase() : "";
      if (ext === "md" || ext === "markdown") return <FileMarkdownOutlined />;
      if (ext === "py") return <CodeOutlined />;
      return <FileOutlined />;
    })();

    return (
      <RightMenu
        items={
          node.relPath
            ? [
                {
                  id: "newFile",
                  title: i18n.text("ai.skill.editor.action.newFile"),
                  onClick: () => handleCreateFile(createBaseDir),
                },
                {
                  id: "newDir",
                  title: i18n.text("ai.skill.editor.action.newDir"),
                  bottomLine: true,
                  onClick: () => handleCreateDir(createBaseDir),
                },
                {
                  id: "rename",
                  title: i18n.text("common.rename"),
                  bottomLine: !node.isDir,
                  onClick: () =>
                    handleRename(node.relPath, node.isDir, node.name),
                },
                ...(!node.isDir
                  ? [
                      {
                        id: "addToChat",
                        title: i18n.text("chat.context.addToChat"),
                        onClick: () => handleAddToChat(node),
                      },
                    ]
                  : []),
              ]
            : [
                {
                  id: "newFile",
                  title: i18n.text("ai.skill.editor.action.newFile"),
                  onClick: () => handleCreateFile(""),
                },
                {
                  id: "newDir",
                  title: i18n.text("ai.skill.editor.action.newDir"),
                  onClick: () => handleCreateDir(""),
                },
              ]
        }
      >
        <span className={classNames(styles.treeTitle, "skillTreeNode")}>
          <span className={styles.treeIcon}>{icon}</span>
          <span className={styles.treeName}>{node.name}</span>

          {node.isDir && (
            <span
              className={styles.nodeActions}
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
            >
              <Tip
                placement={"bottom"}
                text={i18n.text("ai.skill.editor.action.newFile")}
              >
                <Icon
                  onClick={() => handleCreateFile(node.relPath)}
                  type={IconType.NEW_FILE}
                  button={true}
                  size={16}
                />
              </Tip>
              <Tip
                placement={"bottom"}
                text={i18n.text("ai.skill.editor.action.newDir")}
              >
                <FolderAddOutlined
                  className={styles.actionIcon}
                  onClick={() => handleCreateDir(node.relPath)}
                />
              </Tip>
            </span>
          )}
        </span>
      </RightMenu>
    );
  };

  const treeDataWithTitle = useMemo(() => {
    const mapNodes = (nodes: SkillTreeNode[]): SkillTreeNode[] => {
      return nodes.map((n) => {
        return {
          ...n,
          title: buildNodeTitle(n),
          children: n.children ? mapNodes(n.children) : undefined,
        };
      });
    };
    return mapNodes(enhancedTreeData);
  }, [enhancedTreeData, editingNode, i18n]);

  return (
    <div className={styles.container}>
      <PrimaryCollapse
        activeKey={["skill-files"]}
        expandIcon={(item) => {
          return (
            <div className={classNames(styles.icon)}>
              {item.isActive ? (
                <Icon size={16} type={IconType.CHEVRON_DOWN} />
              ) : (
                <Icon size={16} type={IconType.CHEVRON_RIGHT} />
              )}
            </div>
          );
        }}
        items={[
          {
            key: "skill-files",
            label: (
              <div className={styles.titleWrap}>
                <div className={styles.titleText}>
                  {skillName || i18n.text("common.header.menu.file")}
                </div>
                <div
                  className={classNames(styles.titleActions, "filesButton")}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                >
                  <Tip
                    placement={"bottom"}
                    text={i18n.text("ai.skill.editor.action.newFile")}
                  >
                    <Icon
                      onClick={() => handleCreateFile("")}
                      type={IconType.NEW_FILE}
                      button={true}
                      size={16}
                    />
                  </Tip>
                  <Tip
                    placement={"bottom"}
                    text={i18n.text("ai.skill.editor.action.newDir")}
                  >
                    <FolderAddOutlined
                      className={styles.actionIcon}
                      onClick={() => handleCreateDir("")}
                    />
                  </Tip>
                  <Tip placement={"bottom"} text={i18n.text("common.explorer")}>
                    <Icon
                      onClick={() => {
                        onRefresh?.();
                      }}
                      type={IconType.REFRESH}
                      button={true}
                      size={16}
                    />
                  </Tip>
                </div>
              </div>
            ),
            children: (
              <div
                className={classNames(
                  styles.body,
                  styles.treeWrap,
                  styles.tree,
                )}
              >
                <LevelTree<SkillTreeNode>
                  draggable={false}
                  showLine={true}
                  activeKey={selectedKeys?.[0] || ""}
                  expandedKeys={expandedKeys}
                  treeData={treeDataWithTitle}
                  onExpand={(keys) => setExpandedKeys(keys)}
                  onSelect={onTreeSelect}
                />
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};

export default SkillFileTree;
