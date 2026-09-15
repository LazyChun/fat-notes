import React from "react";
import styles from "./CustomSkill.less";
import { useCallback, useEffect, useMemo, useState } from "react";
import classnames from "classnames";
import { Splitter, Spin, message } from "antd";
import { requests } from "utils";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import {
  fetchLatestSkillVersionBySkillId,
  setLatestSkillVersion,
} from "reducers/extension/skillSlice";
import {
  SkillFileEditor,
  SkillFileTree,
  type SkillTreeNode,
} from "./components";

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

interface SkillListItem {
  id?: string;
  name?: string;
  description?: string | null;
}

const ROOT_NODE_KEY = "__skill_root__";

const toTreeData = (nodes: SkillFsNode[]): SkillTreeNode[] => {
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

const CustomSkill: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const activeCatalogKey = useAppSelector(
    (state) => state.extension.activeCatalogKey,
  );
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);

  const [leftSize, setLeftSize] = useState(200);
  const [loadingTree, setLoadingTree] = useState(false);
  const [loadingFile, setLoadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [treeNodes, setTreeNodes] = useState<SkillFsNode[]>([]);
  const [skillName, setSkillName] = useState("");
  const [skillDescription, setSkillDescription] = useState("");
  const [selectedRelPath, setSelectedRelPath] = useState<string | null>(null);
  const [selectedIsDir, setSelectedIsDir] = useState(false);
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");

  const skillId = useMemo(() => {
    const key = String(activeCatalogKey || "");
    const prefix = "customSkills.";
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
      if (!skillId) return;
      setLoadingTree(true);
      try {
        const resp = await requests.post<SkillFsListResp>(
          "/app/ai/listSkillFs",
          {
            id: skillId,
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
    [skillId],
  );

  const readFile = useCallback(
    async (relPath: string) => {
      if (!skillId) return;
      setLoadingFile(true);
      try {
        const resp = await requests.post<{ relPath: string; content: string }>(
          "/app/ai/readSkillFile",
          { id: skillId, relPath },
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
    [skillId],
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
      if (!skillId) return;
      const relPath = joinRel(parentRelDir, name);
      try {
        const resp = await requests.post("/app/ai/ensureSkillFile", {
          id: skillId,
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
    [readFile, refreshTree, skillId],
  );

  const createDir = useCallback(
    async (parentRelDir: string, name: string) => {
      if (!skillId) return;
      const relPath = joinRel(parentRelDir, name);
      try {
        const resp = await requests.post("/app/ai/ensureSkillDir", {
          id: skillId,
          relPath,
          open: false,
        });
        ensureOk(resp);
        await refreshTree(true);
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e));
      }
    },
    [refreshTree, skillId],
  );

  const renamePath = useCallback(
    async (relPath: string, newName: string, isDir: boolean) => {
      if (!skillId) return;
      const parentDir = getParentRelPath(relPath);
      const newRelPath = joinRel(parentDir, newName);
      if (!newRelPath || newRelPath === relPath) return;
      try {
        const resp = await requests.post("/app/ai/renameSkillPath", {
          id: skillId,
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
    [refreshTree, selectedRelPath, skillId],
  );

  const saveFile = useCallback(async () => {
    if (!skillId || !selectedRelPath || selectedIsDir || saving) return;
    setSaving(true);
    try {
      const resp = await requests.post("/app/ai/writeSkillFile", {
        id: skillId,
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
  }, [content, i18n, saving, selectedIsDir, selectedRelPath, skillId]);

  const refreshSkillMeta = useCallback(async () => {
    if (!skillId) return;
    setSkillName(skillId);
    setSkillDescription("");
    const resp = await $.get<SkillListItem[]>("app/extension/listSkills");
    if (!resp.isOk) return;
    const list = Array.isArray(resp.data) ? resp.data : [];
    const item = list.find((it) => String(it.id || "") === skillId);
    if (!item) return;
    const name = String(item.name || "").trim();
    const description = String(item.description || "").trim();
    if (name) {
      setSkillName(name);
    }
    setSkillDescription(description);
  }, [skillId]);

  useEffect(() => {
    if (!skillId) return;
    void refreshSkillMeta();
  }, [refreshSkillMeta, skillId]);

  useEffect(() => {
    const onSkillUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent<SkillListItem>).detail;
      const id = String(detail?.id || "").trim();
      if (!id || id !== skillId) return;
      const name = String(detail?.name || "").trim();
      const description = String(detail?.description || "").trim();
      if (name) {
        setSkillName(name);
      }
      setSkillDescription(description);
    };
    window.addEventListener("extension-skill-updated", onSkillUpdated);
    return () => {
      window.removeEventListener("extension-skill-updated", onSkillUpdated);
    };
  }, [skillId]);

  useEffect(() => {
    if (!skillId) return;
    setSelectedRelPath(null);
    setSelectedIsDir(false);
    setContent("");
    setSavedContent("");
    refreshTree(false);
  }, [refreshTree, skillId]);

  useEffect(() => {
    if (!skillId) return;
    if (!isLoggedIn) {
      dispatch(
        setLatestSkillVersion({
          skillId,
          latestSkillVersion: null,
        }),
      );
      return;
    }
    void dispatch(fetchLatestSkillVersionBySkillId({ skillId }));
  }, [dispatch, isLoggedIn, skillId]);

  if (!skillId) return null;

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
              <SkillFileTree
                skillId={skillId}
                skillName={skillName}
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
              <SkillFileEditor
                skillId={skillId}
                localSkillName={skillName}
                localSkillDescription={skillDescription}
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

export default CustomSkill;
