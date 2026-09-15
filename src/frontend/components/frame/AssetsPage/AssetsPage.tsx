import React, { useCallback, useEffect, useRef, useState } from "react";
import styles from "./AssetsPage.less";
import classnames from "classnames";
import { useI18n } from "hooks";
import { message, Modal, Input } from "antd";
import { IconType } from "enums";
import { Icon } from "components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import {
  fetchAssetList,
  uploadAsset,
  refreshAssetRepository,
  fetchAssetRevision,
  pasteAsset,
  createAssetFolder,
  setClipboardAsset,
} from "reducers/asset/assetSlice";
import {
  AssetToolbar,
  AssetGrid,
  AssetList,
  AssetFilter,
  AssetEmpty,
  AssetInfo,
} from "./components";
import type { AssetInfoPosition } from "./components/AssetInfo/AssetInfo";
import { RightMenu } from "components";

const AUTO_SHOW_DETAIL_STORAGE_KEY = "fat-notes:asset:autoShowDetail";

const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "gif",
  "bmp",
  "webp",
  "svg",
  "ico",
  "avif",
]);

const VIDEO_EXTENSIONS = new Set([
  "mp4",
  "mov",
  "avi",
  "mkv",
  "webm",
  "m4v",
  "flv",
  "wmv",
  "mpeg",
  "mpg",
]);

const AUDIO_EXTENSIONS = new Set([
  "mp3",
  "wav",
  "ogg",
  "flac",
  "aac",
  "m4a",
  "wma",
  "aiff",
  "alac",
]);

const getFileExtension = (filePath?: string) => {
  const match = filePath?.match(/\.([^.\\/]+)$/);
  return match?.[1]?.toLowerCase() || "";
};

const normalizeFileType = (filePath?: string, fileType?: string) => {
  const normalizedType = fileType?.trim().toLowerCase();

  if (
    normalizedType &&
    normalizedType !== "unknown" &&
    normalizedType !== "unknow"
  ) {
    if (
      normalizedType.startsWith("image/") ||
      normalizedType.startsWith("video/") ||
      normalizedType.startsWith("audio/")
    ) {
      return normalizedType;
    }
    if (IMAGE_EXTENSIONS.has(normalizedType)) {
      return `image/${normalizedType}`;
    }
    if (VIDEO_EXTENSIONS.has(normalizedType)) {
      return `video/${normalizedType}`;
    }
    if (AUDIO_EXTENSIONS.has(normalizedType)) {
      return `audio/${normalizedType}`;
    }
  }

  const extension = getFileExtension(filePath);
  if (IMAGE_EXTENSIONS.has(extension)) {
    return `image/${extension}`;
  }
  if (VIDEO_EXTENSIONS.has(extension)) {
    return `video/${extension}`;
  }
  if (AUDIO_EXTENSIONS.has(extension)) {
    return `audio/${extension}`;
  }

  return normalizedType || "unknown";
};

const normalizeAssetPath = (path?: string) => {
  return (path || "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
};

const isPathWithinRoot = (path: string, root: string) => {
  const normalizedPath = normalizeAssetPath(path);
  const normalizedRoot = normalizeAssetPath(root);
  return (
    normalizedPath === normalizedRoot ||
    normalizedPath.startsWith(`${normalizedRoot}/`)
  );
};

const getCategoryTargetFolders = (category?: Asset.Category) => {
  const roots = [
    category?.target_folder,
    ...(category?.target_folders || []),
  ].filter((item): item is string => Boolean(item?.trim()));

  return Array.from(new Set(roots));
};

const getPathName = (path: string) => {
  const normalizedPath = path.replace(/\\/g, "/").replace(/\/+$/, "");
  const parts = normalizedPath.split("/").filter(Boolean);
  return parts[parts.length - 1] || normalizedPath;
};

const findMatchedRoot = (path: string, roots: string[]) => {
  return roots.find((root) => isPathWithinRoot(path, root)) || "";
};

const AssetsPage = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const activeAssetCategory = useAppSelector(
    (state) => state.asset.activeAssetCategory,
  );
  const categories = useAppSelector((state) => state.asset.categories);
  const clipboardAsset = useAppSelector((state) => state.asset.clipboardAsset);
  const activeCategoryObj = React.useMemo(
    () => categories.find((c) => c.id === activeAssetCategory),
    [categories, activeAssetCategory],
  );
  const categoryRoots = React.useMemo(
    () => getCategoryTargetFolders(activeCategoryObj),
    [activeCategoryObj],
  );

  const [assets, setAssets] = useState<Asset.Item[]>([]);
  const [currentPath, setCurrentPath] = useState<string>("");
  const [keyword, setKeyword] = useState("");
  const [fileType, setFileType] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredAsset, setHoveredAsset] = useState<Asset.Item | null>(null);
  const [pinnedAsset, setPinnedAsset] = useState<Asset.Item | null>(null);
  const [infoPosition, setInfoPosition] = useState<AssetInfoPosition>(
    "bottom-right",
  );
  const [autoShowDetail, setAutoShowDetail] = useState<boolean>(() => {
    const stored = localStorage.getItem(AUTO_SHOW_DETAIL_STORAGE_KEY);
    if (stored === null) return true;
    return stored === "true";
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const revisionRef = useRef(0);
  const fetchRequestIdRef = useRef(0);

  const displayedAsset = autoShowDetail ? hoveredAsset : pinnedAsset;

  const computeInfoPosition = useCallback(
    (rect: DOMRect): AssetInfoPosition => {
      const container = containerRef.current;
      if (!container) return "bottom-right";
      const containerRect = container.getBoundingClientRect();
      const midX = rect.left + rect.width / 2;
      const midY = rect.top + rect.height / 2;
      const isRight = midX > containerRect.left + containerRect.width / 2;
      const isBottom = midY > containerRect.top + containerRect.height / 2;
      const vPos = isBottom ? "top" : "bottom";
      const hPos = isRight ? "left" : "right";
      return `${vPos}-${hPos}` as AssetInfoPosition;
    },
    [],
  );

  const handleHoverAsset = useCallback(
    (asset: Asset.Item | null, rect?: DOMRect) => {
      if (!autoShowDetail) return;
      setHoveredAsset(asset);
      if (asset && rect) {
        setInfoPosition(computeInfoPosition(rect));
      }
    },
    [autoShowDetail, computeInfoPosition],
  );

  const handleAssetInfoClick = useCallback(
    (asset: Asset.Item, rect: DOMRect) => {
      setInfoPosition(computeInfoPosition(rect));
      setPinnedAsset((prev) =>
        prev?.guid === asset.guid ? null : asset,
      );
    },
    [computeInfoPosition],
  );

  const handleToggleAutoShowDetail = useCallback(() => {
    setAutoShowDetail((prev) => {
      const next = !prev;
      localStorage.setItem(AUTO_SHOW_DETAIL_STORAGE_KEY, String(next));
      if (next) {
        setPinnedAsset(null);
      } else {
        setHoveredAsset(null);
      }
      return next;
    });
  }, []);

  const handleCloseInfo = useCallback(() => {
    setPinnedAsset(null);
  }, []);

  useEffect(() => {
    dispatch(setClipboardAsset(null));
  }, [currentPath, activeAssetCategory, dispatch]);

  useEffect(() => {
    setCurrentPath((prev) => {
      if (categoryRoots.length === 0) {
        return "";
      }
      if (prev && findMatchedRoot(prev, categoryRoots)) {
        return prev;
      }
      if (categoryRoots.length === 1) {
        return categoryRoots[0];
      }
      return "";
    });
  }, [categoryRoots]);

  const currentRootPath = React.useMemo(
    () => findMatchedRoot(currentPath, categoryRoots),
    [categoryRoots, currentPath],
  );

  const basePath = currentRootPath || categoryRoots[0] || "";

  const displayItems = React.useMemo(() => {
    if (!activeAssetCategory) return [];

    let items = assets;

    if (keyword || tags.length > 0 || fileType.length > 0) {
      return items;
    }

    if (categoryRoots.length === 0) return items;
    if (!currentPath) {
      if (categoryRoots.length === 1) {
        return items;
      }
      return categoryRoots.map((rootPath) => ({
        guid: `folder:${rootPath}`,
        file_name: getPathName(rootPath),
        file_path: rootPath,
        file_type: "folder",
        file_size: 0,
        created_at: 0,
      })) as Asset.Item[];
    }

    const folders = new Map<string, Asset.Item>();
    const files: Asset.Item[] = [];

    const normalizedCurrentPath = currentPath.replace(/\\/g, "/");
    let checkPath = normalizedCurrentPath;
    if (!checkPath.endsWith("/")) {
      checkPath += "/";
    }

    items.forEach((asset) => {
      const normalizedAssetPath = asset.file_path.replace(/\\/g, "/");

      if (normalizedAssetPath.startsWith(checkPath)) {
        const relative = normalizedAssetPath.substring(checkPath.length);

        if (!relative) return;

        const parts = relative.split("/");
        if (parts.length === 1) {
          if (asset.file_type === "folder") {
            folders.set(asset.file_name, asset);
          } else {
            files.push(asset);
          }
        } else if (parts.length > 1) {
          const folderName = parts[0];
          const sep = currentPath.includes("\\") ? "\\" : "/";
          const folderPath = currentPath.endsWith(sep)
            ? currentPath + folderName
            : currentPath + sep + folderName;

          if (!folders.has(folderName)) {
            folders.set(folderName, {
              guid: folderPath,
              file_name: folderName,
              file_path: folderPath,
              file_type: "folder",
              file_size: 0,
              created_at: asset.created_at,
            } as Asset.Item);
          }
        }
      }
    });

    return [...Array.from(folders.values()), ...files];
  }, [
    assets,
    currentPath,
    keyword,
    tags,
    fileType,
    activeAssetCategory,
    categoryRoots,
  ]);

  const fetchAssets = useCallback(async () => {
    const requestId = ++fetchRequestIdRef.current;
    const categoryId = activeAssetCategory;

    if (!categoryId) {
      setAssets([]);
      revisionRef.current = 0;
      return;
    }

    const res = await fetchAssetList({
      category_id: categoryId,
      file_type: fileType.length > 0 ? fileType : undefined,
      keyword,
      tags,
      page: 1,
      page_size: 1000,
    });

    if (requestId !== fetchRequestIdRef.current) {
      return;
    }

    if (res.isOk) {
      setAssets(
        (res.data?.list || []).map((asset) => ({
          ...asset,
          file_type: normalizeFileType(asset.file_path, asset.file_type),
        })),
      );
    }

    const revisionRes = await fetchAssetRevision({
      category_id: categoryId,
    });
    if (requestId === fetchRequestIdRef.current && revisionRes.isOk) {
      revisionRef.current = revisionRes.data?.revision || 0;
    }
  }, [activeAssetCategory, fileType, keyword, tags]);

  useEffect(() => {
    void fetchAssets();
  }, [fetchAssets]);

  useEffect(() => {
    if (!activeAssetCategory) {
      revisionRef.current = 0;
      return;
    }

    const timerId = window.setInterval(async () => {
      const revisionRes = await fetchAssetRevision({
        category_id: activeAssetCategory,
      });
      if (!revisionRes.isOk) {
        return;
      }
      const nextRevision = revisionRes.data?.revision || 0;
      if (nextRevision > revisionRef.current) {
        revisionRef.current = nextRevision;
        await fetchAssets();
      }
    }, 2000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [activeAssetCategory, fetchAssets]);

  const handleRefresh = useCallback(async () => {
    if (!activeAssetCategory) {
      return;
    }
    const res = await refreshAssetRepository({
      category_id: activeAssetCategory,
    });
    if (!res.isOk) {
      message.error(res.message || i18n.text("common.asset.refresh.failed"));
      return;
    }
    await fetchAssets();
    message.success(i18n.text("common.asset.refresh.success"));
  }, [activeAssetCategory, fetchAssets, i18n]);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    const types = e.dataTransfer.types ? Array.from(e.dataTransfer.types) : [];
    if (types.includes("application/fat-asset-guid")) {
      return;
    }
    if (types.includes("Files")) {
      e.preventDefault();
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    const relatedTarget = e.relatedTarget as Node | null;
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
      setIsDragging(false);
    }
  };

  const handleDrop = useCallback(
    async (e: React.DragEvent<HTMLDivElement>) => {
      const types = e.dataTransfer.types
        ? Array.from(e.dataTransfer.types)
        : [];
      if (types.includes("application/fat-asset-guid")) {
        return;
      }

      e.preventDefault();
      setIsDragging(false);
      if (!activeAssetCategory) {
        message.warning(
          i18n.text("common.main.menu.asset.hint") +
            " - " +
            i18n.text("common.select"),
        );
        return;
      }

      const files = Array.from(e.dataTransfer.files);
      if (files.length === 0) return;
      const targetPath =
        currentPath || (categoryRoots.length === 1 ? categoryRoots[0] : "");
      if (!targetPath) {
        message.warning(i18n.text("common.asset.selectFolder"));
        return;
      }

      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file as Blob);
        formData.append("category_id", activeAssetCategory);
        formData.append("target_folder", targetPath);
        try {
          const res = await uploadAsset(formData);
          if (!res.isOk) {
            throw new Error(res.message || "upload failed");
          }
        } catch (err) {
          console.error(err);
          message.error(i18n.text("common.asset.upload.pasteFailed"));
          return;
        }
      }
      message.success(i18n.text("common.asset.upload.success"));
      void fetchAssets();
    },
    [activeAssetCategory, categoryRoots, currentPath, fetchAssets, i18n],
  );

  useEffect(() => {
    const handleGlobalPaste = async (e: ClipboardEvent) => {
      const activeElement = document.activeElement;
      if (
        activeElement instanceof HTMLInputElement ||
        activeElement instanceof HTMLTextAreaElement ||
        (activeElement as HTMLElement).isContentEditable
      ) {
        return;
      }

      if (!activeAssetCategory) return;
      const targetPath =
        currentPath || (categoryRoots.length === 1 ? categoryRoots[0] : "");
      if (!targetPath) {
        return;
      }

      const items = e.clipboardData?.items;
      if (!items) return;

      let hasFiles = false;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/") || item.type.startsWith("video/")) {
          const file = item.getAsFile();
          if (file) {
            hasFiles = true;
            const formData = new FormData();
            formData.append("file", file);
            formData.append("category_id", activeAssetCategory);
            formData.append("target_folder", targetPath);
            try {
              const res = await uploadAsset(formData);
              if (!res.isOk) {
                throw new Error(res.message || "upload failed");
              }
            } catch (err) {
              console.error(err);
              message.error(i18n.text("common.asset.upload.pasteFailed"));
              return;
            }
          }
        }
      }

      if (hasFiles) {
        message.success(i18n.text("common.asset.upload.success"));
        void fetchAssets();
      }
    };

    document.addEventListener("paste", handleGlobalPaste);
    return () => {
      document.removeEventListener("paste", handleGlobalPaste);
    };
  }, [activeAssetCategory, categoryRoots, currentPath, fetchAssets, i18n]);

  const handlePaste = useCallback(async () => {
    if (!activeAssetCategory) {
      message.warning(
        i18n.text("common.main.menu.asset.hint") +
          " - " +
          i18n.text("common.select"),
      );
      return;
    }

    try {
      const targetPath =
        currentPath || (categoryRoots.length === 1 ? categoryRoots[0] : "");
      if (!targetPath) {
        message.warning(i18n.text("common.asset.selectFolder"));
        return;
      }
      const res = await pasteAsset({
        category_id: activeAssetCategory,
        target_folder: targetPath,
      });
      if (res.isOk && res.data?.copied && res.data.copied > 0) {
        message.success(i18n.text("common.asset.upload.success"));
        if (clipboardAsset?.type === "cut") {
          dispatch(setClipboardAsset(null));
        }
        void fetchAssets();
      } else {
        message.info(i18n.text("common.asset.upload.noFiles"));
      }
    } catch (err) {
      console.error(err);
      message.error(i18n.text("common.asset.upload.pasteFailed"));
    }
  }, [
    activeAssetCategory,
    categoryRoots,
    currentPath,
    fetchAssets,
    i18n,
    clipboardAsset,
    dispatch,
  ]);

  const handleNewFolder = useCallback(() => {
    if (!activeAssetCategory) return;
    const targetPath =
      currentPath || (categoryRoots.length === 1 ? categoryRoots[0] : "");
    if (!targetPath) {
      message.warning(i18n.text("common.asset.selectFolder"));
      return;
    }

    let folderName = "";
    Modal.confirm({
      title: i18n.text("common.newFolder"),
      okText: i18n.text("common.ok"),
      cancelText: i18n.text("common.cancel"),
      content: (
        <Input
          autoFocus={true}
          placeholder={i18n.text("common.input.placeholder")}
          onChange={(e) => {
            folderName = e.target.value;
          }}
        />
      ),
      onOk: async () => {
        const name = folderName.trim();
        if (!name) {
          message.error(i18n.text("ai.skill.editor.input.required"));
          return Promise.reject();
        }
        try {
          const res = await createAssetFolder({
            category_id: activeAssetCategory,
            target_folder: targetPath,
            folder_name: name,
          });
          if (res.isOk) {
            message.success(i18n.text("common.save.success"));
            void fetchAssets();
          } else {
            message.error(res.message || i18n.text("common.error.unknown"));
          }
        } catch (err) {
          console.error(err);
          message.error(i18n.text("common.error.unknown"));
        }
      },
    });
  }, [activeAssetCategory, categoryRoots, currentPath, fetchAssets, i18n]);

  // Fix stale closure caused by RightMenu's aggressive useMemo cache on items
  const handlePasteRef = useRef(handlePaste);
  const handleNewFolderRef = useRef(handleNewFolder);
  useEffect(() => {
    handlePasteRef.current = handlePaste;
    handleNewFolderRef.current = handleNewFolder;
  }, [handlePaste, handleNewFolder]);

  const rightMenuItems = React.useMemo(() => {
    return [
      {
        id: "paste",
        title: i18n.text("common.paste"),
        onClick: () => handlePasteRef.current(),
      },
      {
        id: "newFolder",
        title: i18n.text("common.newFolder"),
        onClick: () => handleNewFolderRef.current(),
      },
    ];
  }, [i18n]);

  if (!activeAssetCategory) {
    return <AssetEmpty hint={i18n.text("common.main.menu.asset.hint")} />;
  }
  return (
    <RightMenu items={rightMenuItems}>
      <div
        ref={containerRef}
        className={classnames(styles.container, {
          [styles.dragging]: isDragging,
        })}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <AssetToolbar
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onRefresh={handleRefresh}
          currentPath={currentPath}
          basePath={basePath}
          onNavigate={setCurrentPath}
          autoShowDetail={autoShowDetail}
          onToggleAutoShowDetail={handleToggleAutoShowDetail}
        />
        <AssetFilter
          keyword={keyword}
          onKeywordChange={setKeyword}
          fileType={fileType}
          onFileTypeChange={setFileType}
          tags={tags}
          onTagsChange={setTags}
        />
        <div className={styles.content}>
          {!activeAssetCategory ? (
            <div className={styles.emptyState}>
              {i18n.text("common.main.menu.asset.hint")}
            </div>
          ) : displayItems.length === 0 ? (
            <div className={styles.emptyState}>
              {i18n.text("common.asset.upload.dropHint")}
            </div>
          ) : viewMode === "grid" ? (
            <AssetGrid
              assets={displayItems}
              keyword={keyword}
              onRefresh={fetchAssets}
              onNavigate={setCurrentPath}
              autoShowDetail={autoShowDetail}
              activeAssetGuid={pinnedAsset?.guid || null}
              onHoverAsset={handleHoverAsset}
              onAssetInfoClick={handleAssetInfoClick}
            />
          ) : (
            <AssetList
              assets={displayItems}
              keyword={keyword}
              onRefresh={fetchAssets}
              onNavigate={setCurrentPath}
              autoShowDetail={autoShowDetail}
              activeAssetGuid={pinnedAsset?.guid || null}
              onHoverAsset={handleHoverAsset}
              onAssetInfoClick={handleAssetInfoClick}
            />
          )}
        </div>
        <AssetInfo
          asset={displayedAsset}
          position={infoPosition}
          onClose={!autoShowDetail && displayedAsset ? handleCloseInfo : undefined}
        />

        {isDragging && (
          <div className={styles.dragOverlay}>
            <div className={styles.dragMessage}>
              <Icon
                type={IconType.ADD}
                size={48}
                style={{ marginBottom: 16 }}
              />
              <div>{i18n.text("common.asset.upload.dropToCategory")}</div>
            </div>
          </div>
        )}
      </div>
    </RightMenu>
  );
};

export default AssetsPage;
