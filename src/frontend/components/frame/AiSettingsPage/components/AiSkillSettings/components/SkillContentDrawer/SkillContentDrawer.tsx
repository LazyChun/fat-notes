import React, { useCallback, useEffect, useMemo, useRef } from "react";
import styles from "./SkillContentDrawer.less";
import {
  Button,
  Drawer,
  Empty,
  Input,
  Modal,
  Space,
  Spin,
  message,
} from "antd";
import {
  FileAddOutlined,
  FileImageOutlined,
  FileMarkdownOutlined,
  FileOutlined,
  FolderAddOutlined,
  FolderOutlined,
  FolderOpenOutlined,
  CodeOutlined,
  ReloadOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import { RightMenu, Tip } from "components";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";
import requests from "@/utils/requests";
import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import { Splitter, Tree, type GetProps } from "antd";
import type { SkillItem } from "reducers/settings/aiSlice";
import type { BasicDataNode, EventDataNode } from "antd/es/tree";
import { IconButton } from "components";

loader.config({ monaco });

interface SkillContentDrawerProps {
  open: boolean;
  skill: SkillItem | null;
  onClose: () => void;
}

interface SkillFsNode {
  name: string;
  relPath: string;
  isDir: boolean;
  children?: SkillFsNode[];
}

interface SkillFsListResp {
  root: string;
  nodes: SkillFsNode[];
}

type SkillTreeNode = BasicDataNode & {
  key: string;
  title: string;
  isDir: boolean;
  relPath: string;
  children?: SkillTreeNode[];
};

type AntTreeProps = GetProps<typeof Tree>;

type TreeSelectInfo = {
  event: "select";
  selected: boolean;
  node: EventDataNode<SkillTreeNode>;
  selectedNodes: SkillTreeNode[];
  nativeEvent: MouseEvent;
};

const SkillContentDrawer: React.FC<SkillContentDrawerProps> = (props) => {
  const { open, skill, onClose } = props;
  const i18n = useI18n();

  const [loadingTree, setLoadingTree] = useSafeState(false);
  const [loadingFile, setLoadingFile] = useSafeState(false);
  const [leftSize, setLeftSize] = useSafeState<number>(380);
  const [treeNodes, setTreeNodes] = useSafeState<SkillFsNode[]>([]);
  const [selectedRelPath, setSelectedRelPath] = useSafeState<string | null>(
    null,
  );
  const [selectedIsDir, setSelectedIsDir] = useSafeState<boolean>(false);
  const [content, setContent] = useSafeState<string>("");
  const [savedContent, setSavedContent] = useSafeState<string>("");

  const ensureOk = <T,>(resp: Resp<T>) => {
    if (!resp.isOk) throw new Error(resp.message || "Request failed");
    return resp.data;
  };

  const hasUnsaved = useMemo(() => {
    if (!selectedRelPath) return false;
    if (selectedIsDir) return false;
    return content !== savedContent;
  }, [content, savedContent, selectedIsDir, selectedRelPath]);

  const ext = useMemo(() => {
    if (!selectedRelPath) return "";
    const idx = selectedRelPath.lastIndexOf(".");
    if (idx < 0) return "";
    return selectedRelPath.slice(idx + 1).toLowerCase();
  }, [selectedRelPath]);

  const language = useMemo(() => {
    if (ext === "md" || ext === "markdown") return "markdown";
    if (ext === "py") return "python";
    return "plaintext";
  }, [ext]);

  const supported = useMemo(() => {
    if (ext === "md" || ext === "markdown" || ext === "py") return true;
    if (
      ["png", "jpg", "jpeg", "gif", "bmp", "webp", "svg", "ico"].includes(ext)
    )
      return true;
    return false;
  }, [ext]);

  const isImage = useMemo(() => {
    return ["png", "jpg", "jpeg", "gif", "bmp", "webp", "svg", "ico"].includes(
      ext,
    );
  }, [ext]);

  const toTreeData = (nodes: SkillFsNode[]): SkillTreeNode[] => {
    return nodes.map((n) => {
      return {
        key: n.relPath,
        title: n.name,
        isDir: n.isDir,
        relPath: n.relPath,
        children: n.children ? toTreeData(n.children) : undefined,
      };
    });
  };

  const treeData = useMemo(() => {
    return toTreeData(treeNodes);
  }, [treeNodes]);

  const refreshTree = useCallback(
    async (keepSelection?: boolean) => {
      if (!skill?.id) return;
      setLoadingTree(true);
      try {
        const resp = await requests.post<SkillFsListResp>(
          "/app/ai/listSkillFs",
          {
            id: skill.id,
          },
        );
        const data = ensureOk(resp);
        setTreeNodes(data.nodes || []);
        if (!keepSelection) {
          setSelectedRelPath(null);
          setSelectedIsDir(false);
          setContent("");
          setSavedContent("");
        }
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e));
      } finally {
        setLoadingTree(false);
      }
    },
    [
      setContent,
      setLoadingTree,
      setSavedContent,
      setSelectedIsDir,
      setSelectedRelPath,
      setTreeNodes,
      skill?.id,
    ],
  );

  const readFile = async (relPath: string) => {
    if (!skill?.id) return;
    setLoadingFile(true);
    try {
      const resp = await requests.post<{ relPath: string; content: string }>(
        "/app/ai/readSkillFile",
        { id: skill.id, relPath },
      );
      const data = ensureOk(resp);
      setContent(data.content || "");
      setSavedContent(data.content || "");
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
      setContent("");
      setSavedContent("");
    } finally {
      setLoadingFile(false);
    }
  };

  const openSkillRoot = async () => {
    if (!skill?.id) return;
    try {
      const resp = await requests.post("/app/ai/openSkillFolder", {
        id: skill.id,
      });
      ensureOk(resp);
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    }
  };

  const openInExplorer = async (relPath: string) => {
    if (!skill?.id) return;
    try {
      const resp = await requests.post("/app/ai/openSkillPathInExplorer", {
        id: skill.id,
        relPath,
      });
      ensureOk(resp);
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    }
  };

  const confirmIfUnsaved = async () => {
    if (!hasUnsaved) return true;
    return await $.confirm(
      i18n.text("ai.skill.editor.unsaved.title"),
      i18n.text("ai.skill.editor.unsaved.content"),
    );
  };

  const handleSelect: AntTreeProps["onSelect"] = (keys, info) => {
    const relPath = String(keys?.[0] || "");
    if (!relPath) return;
    const typed = info as unknown as TreeSelectInfo;
    const node = typed?.node as unknown as SkillTreeNode | undefined;
    void (async () => {
      const ok = await confirmIfUnsaved();
      if (!ok) return;
      setSelectedRelPath(relPath);
      const isDir = Boolean(node?.isDir);
      setSelectedIsDir(isDir);
      setContent("");
      setSavedContent("");
      if (!isDir) {
        await readFile(relPath);
      }
    })();
  };

  const createPathDialog = (
    title: string,
    placeholder: string,
    onOk: (value: string) => Promise<void>,
  ) => {
    let value = "";
    Modal.confirm({
      title,
      okText: i18n.text("common.ok"),
      cancelText: i18n.text("common.cancel"),
      content: (
        <Input
          autoFocus={true}
          placeholder={placeholder}
          onChange={(e) => {
            value = e.target.value;
          }}
        />
      ),
      onOk: async () => {
        const v = value.trim();
        if (!v) {
          message.error(i18n.text("ai.skill.editor.input.required"));
          return Promise.reject();
        }
        await onOk(v);
      },
    });
  };

  const baseDirOfSelection = (relPath: string | null, isDir: boolean) => {
    if (!relPath) return "";
    if (isDir) return relPath;
    const idx = relPath.lastIndexOf("/");
    if (idx < 0) return "";
    return relPath.slice(0, idx);
  };

  const joinRel = (dir: string, name: string) => {
    const d = String(dir || "")
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")
      .replace(/\/+$/, "");
    const n = String(name || "")
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");
    if (!d) return n;
    return `${d}/${n}`;
  };

  const createFile = async (parentRelDir: string) => {
    if (!skill?.id) return;
    createPathDialog(
      i18n.text("ai.skill.editor.action.newFile"),
      i18n.text("ai.skill.editor.action.newFile.placeholder"),
      async (name) => {
        const relPath = joinRel(parentRelDir, name);
        const resp = await requests.post("/app/ai/ensureSkillFile", {
          id: skill.id,
          relPath,
          content: "",
          open: false,
        });
        ensureOk(resp);
        await refreshTree(true);
        setSelectedRelPath(relPath);
        setSelectedIsDir(false);
        await readFile(relPath);
      },
    );
  };

  const createDir = async (parentRelDir: string) => {
    if (!skill?.id) return;
    createPathDialog(
      i18n.text("ai.skill.editor.action.newDir"),
      i18n.text("ai.skill.editor.action.newDir.placeholder"),
      async (name) => {
        const relPath = joinRel(parentRelDir, name);
        const resp = await requests.post("/app/ai/ensureSkillDir", {
          id: skill.id,
          relPath,
          open: false,
        });
        ensureOk(resp);
        await refreshTree(true);
      },
    );
  };

  const renamePath = async (relPath: string) => {
    if (!skill?.id) return;
    const parent = baseDirOfSelection(relPath, false);
    const currentName = relPath.split("/").pop() || relPath;
    let value = currentName;
    Modal.confirm({
      title: i18n.text("common.rename"),
      okText: i18n.text("common.ok"),
      cancelText: i18n.text("common.cancel"),
      content: (
        <Input
          autoFocus={true}
          defaultValue={currentName}
          onChange={(e) => {
            value = e.target.value;
          }}
        />
      ),
      onOk: async () => {
        const name = value.trim();
        if (!name) {
          message.error(i18n.text("ai.skill.editor.input.required"));
          return Promise.reject();
        }
        const newRelPath = joinRel(parent, name);
        const resp = await requests.post("/app/ai/renameSkillPath", {
          id: skill.id,
          oldRelPath: relPath,
          newRelPath,
        });
        ensureOk(resp);
        await refreshTree(true);
        if (selectedRelPath === relPath) {
          setSelectedRelPath(newRelPath);
        }
      },
    });
  };

  const deletePath = async (relPath: string, isDir: boolean) => {
    if (!skill?.id) return;
    const ok = await $.confirm(
      i18n.text("common.delete"),
      isDir
        ? i18n.text("ai.skill.editor.delete.dir.confirm")
        : i18n.text("ai.skill.editor.delete.file.confirm"),
    );
    if (!ok) return;
    try {
      const resp = await requests.post("/app/ai/deleteSkillPath", {
        id: skill.id,
        relPath,
      });
      ensureOk(resp);
      if (selectedRelPath === relPath) {
        setSelectedRelPath(null);
        setSelectedIsDir(false);
        setContent("");
        setSavedContent("");
      }
      await refreshTree(true);
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    }
  };

  const onDrop: AntTreeProps["onDrop"] = async (info) => {
    if (!skill?.id) return;
    const { node, dragNode, dropToGap } = info;
    const dragData = dragNode as unknown as SkillTreeNode;
    const targetData = node as unknown as SkillTreeNode;

    const sourceRelPath = dragData.relPath;
    const sourceName = dragData.title as string;

    let targetParentPath = "";

    // Determine target parent directory
    if (!dropToGap) {
      // Dropped ONTO the node
      if (targetData.isDir) {
        targetParentPath = targetData.relPath;
      } else {
        // If dropped onto a file, treat as dropping into its parent directory
        const idx = targetData.relPath.lastIndexOf("/");
        targetParentPath = idx >= 0 ? targetData.relPath.slice(0, idx) : "";
      }
    } else {
      // Dropped between nodes (same level as target node)
      const idx = targetData.relPath.lastIndexOf("/");
      targetParentPath = idx >= 0 ? targetData.relPath.slice(0, idx) : "";
    }

    // Check if moving to same parent (no-op for file system structure without manual ordering)
    const currentParentPath = (() => {
      const idx = sourceRelPath.lastIndexOf("/");
      return idx >= 0 ? sourceRelPath.slice(0, idx) : "";
    })();

    if (targetParentPath === currentParentPath) {
      return;
    }

    // Check if moving parent into its own child
    if (
      dragData.isDir &&
      (targetParentPath === sourceRelPath ||
        targetParentPath.startsWith(sourceRelPath + "/"))
    ) {
      return;
    }

    const newRelPath = joinRel(targetParentPath, sourceName);

    try {
      const resp = await requests.post("/app/ai/renameSkillPath", {
        id: skill.id,
        oldRelPath: sourceRelPath,
        newRelPath,
      });
      ensureOk(resp);
      await refreshTree(true);
      // If the moved file was selected, update selection path
      if (selectedRelPath === sourceRelPath) {
        setSelectedRelPath(newRelPath);
      } else if (
        selectedRelPath &&
        selectedRelPath.startsWith(sourceRelPath + "/")
      ) {
        // If a parent folder was moved, update selection if it was inside
        const suffix = selectedRelPath.slice(sourceRelPath.length);
        setSelectedRelPath(newRelPath + suffix);
      }
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    }
  };

  const save = async () => {
    if (!skill?.id || !selectedRelPath || selectedIsDir) return;
    try {
      const resp = await requests.post("/app/ai/writeSkillFile", {
        id: skill.id,
        relPath: selectedRelPath,
        content,
      });
      ensureOk(resp);
      setSavedContent(content);
      message.success(i18n.text("common.save.success"));
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    }
  };

  const importFile = async (targetDir: string, file: File) => {
    if (!skill?.id) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      if (!base64) return;

      try {
        const resp = await requests.post("/app/ai/importSkillFile", {
          id: skill.id,
          relPath: targetDir,
          fileName: file.name,
          content: base64,
        });
        ensureOk(resp);
        message.success(`${i18n.text("common.import")}: ${file.name}`);
        await refreshTree(true);
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExternalDrop = async (e: React.DragEvent) => {
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      const files = Array.from(e.dataTransfer.files);
      for (const file of files) {
        await importFile(actionParentDir, file);
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes("Files")) {
      e.preventDefault();
    }
  };

  const saveRef = useRef(save);
  saveRef.current = save;

  const handleEditorDidMount = (
    editor: monaco.editor.IStandaloneCodeEditor,
    monacoInstance: typeof monaco,
  ) => {
    editor.addCommand(
      monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.KeyS,
      () => {
        saveRef.current();
      },
    );
  };

  const onCloseInternal = async () => {
    const ok = await confirmIfUnsaved();
    if (!ok) return;
    onClose();
  };

  useEffect(() => {
    if (!open || !skill?.id) return;
    refreshTree(false);
  }, [open, refreshTree, skill?.id]);

  const selectedKeys = useMemo(() => {
    return selectedRelPath ? [selectedRelPath] : [];
  }, [selectedRelPath]);

  const actionParentDir = useMemo(() => {
    return baseDirOfSelection(selectedRelPath, selectedIsDir);
  }, [selectedIsDir, selectedRelPath]);

  const title = useMemo(() => {
    if (!skill) return i18n.text("ai.skill.editor.title");
    return `${i18n.text("ai.skill.editor.title")} · ${skill.name || skill.id}`;
  }, [i18n, skill]);

  const renderTitle: AntTreeProps["titleRender"] = (nodeData) => {
    const node = nodeData as unknown as SkillTreeNode;
    const parentDir = baseDirOfSelection(node.relPath, node.isDir);
    const createBaseDir = node.isDir ? node.relPath : parentDir;
    const icon = (() => {
      if (node.isDir) return <FolderOutlined />;
      const dot = node.relPath.lastIndexOf(".");
      const e = dot >= 0 ? node.relPath.slice(dot + 1).toLowerCase() : "";
      if (e === "md" || e === "markdown") return <FileMarkdownOutlined />;
      if (e === "py") return <CodeOutlined />;
      if (
        ["png", "jpg", "jpeg", "gif", "bmp", "webp", "svg", "ico"].includes(e)
      )
        return <FileImageOutlined />;
      return <FileOutlined />;
    })();
    return (
      <RightMenu
        items={[
          {
            id: "openInExplorer",
            title: i18n.text("ai.skill.editor.action.openInExplorer"),
            onClick: () => openInExplorer(node.relPath),
            bottomLine: true,
          },
          {
            id: "newFile",
            title: i18n.text("ai.skill.editor.action.newFile"),
            onClick: () => createFile(createBaseDir),
          },
          {
            id: "newDir",
            title: i18n.text("ai.skill.editor.action.newDir"),
            bottomLine: true,
            onClick: () => createDir(createBaseDir),
          },
          {
            id: "rename",
            title: i18n.text("common.rename"),
            disabled: node.relPath === "",
            onClick: () => renamePath(node.relPath),
          },
          {
            id: "delete",
            title: i18n.text("common.delete"),
            disabled: node.relPath === "",
            onClick: () => deletePath(node.relPath, node.isDir),
          },
        ]}
      >
        <span className={styles.treeTitle}>
          <span className={styles.treeIcon}>{icon}</span>
          <span className={styles.treeName}>{node.title}</span>
        </span>
      </RightMenu>
    );
  };

  return (
    <Drawer
      open={open}
      style={{ width: "88vw" }}
      //size={{ width: "88vw" }}
      title={title}
      onClose={onCloseInternal}
      destroyOnClose={true}
      styles={{
        content: { height: "100%" },
        body: {
          padding: 0,
          height: "100%",
          display: "flex",
          flexDirection: "column",
        },
      }}
      extra={
        <Space>
          <Tip title={i18n.text("common.save")} type={"tooltip"}>
            <Button
              icon={<SaveOutlined />}
              disabled={
                !selectedRelPath || selectedIsDir || !supported || !hasUnsaved
              }
              onClick={save}
            />
          </Tip>
          <Tip title={i18n.text("ai.skill.action.openFolder")} type={"tooltip"}>
            <Button icon={<FolderOpenOutlined />} onClick={openSkillRoot} />
          </Tip>
          <Tip title={i18n.text("common.refresh")} type={"tooltip"}>
            <Button
              icon={<ReloadOutlined />}
              onClick={() => refreshTree(true)}
            />
          </Tip>
        </Space>
      }
    >
      <div className={styles.body}>
        <Splitter
          className={styles.splitter}
          onResize={(values) => {
            const next = Number(values?.[0]);
            if (!Number.isFinite(next)) return;
            setLeftSize(next);
          }}
        >
          <Splitter.Panel
            size={leftSize}
            min={320}
            max={640}
            style={{ width: leftSize, minWidth: leftSize, maxWidth: leftSize }}
          >
            <div className={styles.left}>
              <div className={styles.leftToolbar}>
                <Space size={8}>
                  <div className={styles.toolbarAction}>
                    <Tip
                      title={i18n.text("ai.skill.editor.action.newFile")}
                      type={"tooltip"}
                    >
                      <IconButton
                        size={24}
                        onClick={() => createFile(actionParentDir)}
                        type={"icon"}
                      >
                        <FileAddOutlined />
                      </IconButton>
                    </Tip>
                  </div>
                  <div className={styles.toolbarAction}>
                    <Tip
                      title={i18n.text("ai.skill.editor.action.newDir")}
                      type={"tooltip"}
                    >
                      <IconButton
                        size={24}
                        type={"icon"}
                        onClick={() => createDir(actionParentDir)}
                      >
                        <FolderAddOutlined />
                      </IconButton>
                    </Tip>
                  </div>
                </Space>
              </div>
              <div
                className={styles.treeWrap}
                onDrop={handleExternalDrop}
                onDragOver={handleDragOver}
              >
                <Spin spinning={loadingTree}>
                  {treeData.length ? (
                    <Tree
                      treeData={treeData}
                      selectedKeys={selectedKeys}
                      onSelect={handleSelect}
                      titleRender={renderTitle}
                      blockNode={true}
                      showLine={true}
                      draggable={{ icon: false }}
                      onDrop={onDrop}
                    />
                  ) : (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={i18n.text("ai.skill.editor.empty")}
                    />
                  )}
                </Spin>
              </div>
            </div>
          </Splitter.Panel>
          <Splitter.Panel>
            <div className={styles.right}>
              <div className={styles.editorWrap}>
                {!selectedRelPath ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={i18n.text("ai.skill.editor.select.hint")}
                  />
                ) : selectedIsDir ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={i18n.text("ai.skill.editor.dir.hint")}
                  />
                ) : !supported ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={i18n.text("ai.skill.editor.unsupported")}
                  />
                ) : isImage ? (
                  <div className={styles.imagePreview}>
                    <img src={content} alt={selectedRelPath} />
                  </div>
                ) : (
                  <Spin
                    spinning={loadingFile}
                    classNames={{ root: styles.spinWrap }}
                  >
                    <Editor
                      height={"100%"}
                      language={language}
                      value={content}
                      onChange={(v) => setContent(v ?? "")}
                      onMount={handleEditorDidMount}
                      options={{
                        minimap: { enabled: false },
                        wordWrap: "on",
                        automaticLayout: true,
                      }}
                    />
                  </Spin>
                )}
              </div>
            </div>
          </Splitter.Panel>
        </Splitter>
      </div>
    </Drawer>
  );
};

export default SkillContentDrawer;
