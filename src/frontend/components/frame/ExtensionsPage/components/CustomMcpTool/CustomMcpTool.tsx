import React from "react";
import styles from "./CustomMcpTool.less";
import { useCallback, useEffect, useMemo, useState } from "react";
import classnames from "classnames";
import { Splitter, Spin, message } from "antd";
import requests from "@/utils/requests";
import { useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import {
  McpToolFileEditor,
  McpToolFileTree,
  type McpToolTreeNode,
} from "./components";

interface ToolFsNode {
  name: string;
  relPath: string;
  isDir: boolean;
  children?: ToolFsNode[];
}

interface ToolFsListResp {
  root: string;
  nodes: ToolFsNode[];
}

interface ToolListItem {
  id?: string;
  name?: string;
}

const ROOT_NODE_KEY = "__tool_root__";

const toTreeData = (nodes: ToolFsNode[]): McpToolTreeNode[] => {
  return nodes.map((node) => {
    return {
      id: node.relPath,
      key: node.relPath,
      name: node.name,
      isDir: node.isDir,
      relPath: node.relPath,
      children: node.children ? toTreeData(node.children) : undefined,
    };
  });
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

const getParentRelPath = (relPath: string) => {
  const idx = relPath.lastIndexOf("/");
  if (idx < 0) return "";
  return relPath.slice(0, idx);
};

const ensureOk = <T,>(resp: Resp<T>) => {
  if (!resp.isOk) throw new Error(resp.message || "Request failed");
  return resp.data;
};

const CustomMcpTool: React.FC = () => {
  const i18n = useI18n();
  const activeCatalogKey = useAppSelector(
    (state) => state.extension.activeCatalogKey,
  );

  const [leftSize, setLeftSize] = useState(200);
  const [loadingTree, setLoadingTree] = useState(false);
  const [loadingFile, setLoadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [treeNodes, setTreeNodes] = useState<ToolFsNode[]>([]);
  const [toolName, setToolName] = useState("");
  const [selectedRelPath, setSelectedRelPath] = useState<string | null>(null);
  const [selectedIsDir, setSelectedIsDir] = useState(false);
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");

  const toolId = useMemo(() => {
    const key = String(activeCatalogKey || "");
    const prefix = "customMcpTools.";
    if (!key.startsWith(prefix)) return "";
    return key.slice(prefix.length);
  }, [activeCatalogKey]);

  const treeData = useMemo(() => {
    return toTreeData(treeNodes);
  }, [treeNodes]);

  const selectedKeys = useMemo(() => {
    return selectedRelPath ? [selectedRelPath] : [ROOT_NODE_KEY];
  }, [selectedRelPath]);

  const hasUnsaved = useMemo(() => {
    if (!selectedRelPath || selectedIsDir) return false;
    return content !== savedContent;
  }, [content, savedContent, selectedIsDir, selectedRelPath]);

  const refreshTree = useCallback(
    async (keepSelection?: boolean) => {
      if (!toolId) return;
      setLoadingTree(true);
      try {
        const resp = await requests.post<ToolFsListResp>(
          "/app/mcp/listToolFs",
          {
            id: toolId,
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
    [toolId],
  );

  const readFile = useCallback(
    async (relPath: string) => {
      if (!toolId) return;
      setLoadingFile(true);
      try {
        const resp = await requests.post<{ relPath: string; content: string }>(
          "/app/mcp/readToolFile",
          { id: toolId, relPath },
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
    },
    [toolId],
  );

  const handleSelect = useCallback(
    async (relPath: string, isDir: boolean) => {
      if (!relPath) {
        setSelectedRelPath(null);
        setSelectedIsDir(true);
        setContent("");
        setSavedContent("");
        return;
      }
      setSelectedRelPath(relPath);
      setSelectedIsDir(isDir);
      if (isDir) {
        setContent("");
        setSavedContent("");
        return;
      }
      await readFile(relPath);
    },
    [readFile],
  );

  const createFile = useCallback(
    async (parentRelDir: string, name: string) => {
      if (!toolId) return;
      const relPath = joinRel(parentRelDir, name);
      try {
        const resp = await requests.post("/app/mcp/ensureToolFile", {
          id: toolId,
          relPath,
          content: "",
          open: false,
        });
        ensureOk(resp);
        await refreshTree(true);
        setSelectedRelPath(relPath);
        setSelectedIsDir(false);
        await readFile(relPath);
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e));
      }
    },
    [readFile, refreshTree, toolId],
  );

  const createDir = useCallback(
    async (parentRelDir: string, name: string) => {
      if (!toolId) return;
      const relPath = joinRel(parentRelDir, name);
      try {
        const resp = await requests.post("/app/mcp/ensureToolDir", {
          id: toolId,
          relPath,
          open: false,
        });
        ensureOk(resp);
        await refreshTree(true);
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e));
      }
    },
    [refreshTree, toolId],
  );

  const renamePath = useCallback(
    async (relPath: string, newName: string, isDir: boolean) => {
      if (!toolId) return;
      const parentDir = getParentRelPath(relPath);
      const newRelPath = joinRel(parentDir, newName);
      if (!newRelPath || newRelPath === relPath) return;
      try {
        const resp = await requests.post("/app/mcp/renameToolPath", {
          id: toolId,
          oldRelPath: relPath,
          newRelPath,
        });
        ensureOk(resp);
        await refreshTree(true);
        if (selectedRelPath === relPath) {
          setSelectedRelPath(newRelPath);
        } else if (
          isDir &&
          selectedRelPath &&
          selectedRelPath.startsWith(`${relPath}/`)
        ) {
          const suffix = selectedRelPath.slice(relPath.length);
          setSelectedRelPath(`${newRelPath}${suffix}`);
        }
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e));
      }
    },
    [refreshTree, selectedRelPath, toolId],
  );

  const saveFile = useCallback(async () => {
    if (!toolId || !selectedRelPath || selectedIsDir || saving) return;
    setSaving(true);
    try {
      const resp = await requests.post("/app/mcp/writeToolFile", {
        id: toolId,
        relPath: selectedRelPath,
        content,
      });
      ensureOk(resp);
      setSavedContent(content);
      message.success(i18n.text("common.save.success"));
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }, [content, i18n, saving, selectedIsDir, selectedRelPath, toolId]);

  useEffect(() => {
    if (!toolId) return;
    setToolName(toolId);
    (async () => {
      const resp = await $.get<ToolListItem[]>("app/extension/listMcpTools");
      if (!resp.isOk) return;
      const list = Array.isArray(resp.data) ? resp.data : [];
      const item = list.find((it) => String(it.id || "") === toolId);
      if (!item) return;
      const name = String(item.name || "").trim();
      if (!name) return;
      setToolName(name);
    })();
  }, [toolId]);

  useEffect(() => {
    if (!toolId) return;
    setSelectedRelPath(null);
    setSelectedIsDir(false);
    setContent("");
    setSavedContent("");
    refreshTree(false);
  }, [refreshTree, toolId]);

  if (!toolId) return null;

  return (
    <div className={classnames(styles.container)}>
      <Spin
        style={{ height: "100%", display: "flex", flexDirection: "column" }}
        spinning={loadingTree}
      >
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
            min={280}
            max={640}
            style={{ width: leftSize, minWidth: leftSize, maxWidth: leftSize }}
          >
            <div className={styles.treeWrap}>
              <McpToolFileTree
                toolId={toolId}
                toolName={toolName}
                treeData={treeData}
                selectedKeys={selectedKeys}
                onSelect={(relPath, isDir) => void handleSelect(relPath, isDir)}
                onCreateFile={createFile}
                onCreateDir={createDir}
                onRename={renamePath}
                onRefresh={() => refreshTree(true)}
              />
            </div>
          </Splitter.Panel>
          <Splitter.Panel min={360}>
            <div className={styles.editorWrap}>
              <McpToolFileEditor
                toolId={toolId}
                loading={loadingFile || saving}
                selectedRelPath={selectedRelPath}
                selectedIsDir={selectedIsDir}
                content={content}
                hasUnsaved={hasUnsaved}
                onChange={setContent}
                onSave={saveFile}
              />
            </div>
          </Splitter.Panel>
        </Splitter>
      </Spin>
    </div>
  );
};

export default CustomMcpTool;
