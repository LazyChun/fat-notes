import React, { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./MyCollection.less";
import classnames from "classnames";
import { Button, Checkbox, Input, Spin, message } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  bumpCollectionsRevision,
  setActiveCatalogKey,
} from "reducers/extension/extensionSlice";
import { COLLECTION_MEMBER_TYPES } from "../collectionInstall";
import ExportDirField from "../ExportDirField/ExportDirField";

interface CollectionItem {
  id: string;
  type: string;
  name: string;
}

interface Candidate extends CollectionItem {
  description: string;
  version: string;
}

interface CollectionDetail {
  id: string;
  name: string;
  description: string;
  items: CollectionItem[];
}

interface CandidateResp {
  groups?: Record<string, Candidate[]>;
}

const memberKey = (type: string, id: string) => `${type}:${id}`;

const MyCollection: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const activeCatalogKey = useAppSelector(
    (state) => state.extension.activeCatalogKey,
  );
  const collectionId = String(activeCatalogKey || "").startsWith("myCollections.")
    ? String(activeCatalogKey).slice("myCollections.".length)
    : "";
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [building, setBuilding] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<Record<string, CollectionItem>>({});
  const [groups, setGroups] = useState<Record<string, Candidate[]>>({});
  const [searchText, setSearchText] = useState("");
  const [debouncedSearchText, setDebouncedSearchText] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchText(searchText.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const loadCollection = useCallback(async () => {
    if (!collectionId) return;
    setLoading(true);
    try {
      const resp = await $.get<CollectionDetail>(
        `app/extension/getCollection/${collectionId}`,
      );
      if (!resp.isOk || !resp.data) {
        message.error(resp.message || "error");
        return;
      }
      const data = resp.data;
      setName(String(data.name || ""));
      setDescription(String(data.description || ""));
      const next: Record<string, CollectionItem> = {};
      (Array.isArray(data.items) ? data.items : []).forEach((item) => {
        const id = String(item.id || "").trim();
        const type = String(item.type || "").trim();
        if (!id || !type) return;
        next[memberKey(type, id)] = {
          id,
          type,
          name: String(item.name || id),
        };
      });
      setSelected(next);
    } finally {
      setLoading(false);
    }
  }, [collectionId]);

  const loadCandidates = useCallback(async () => {
    const resp = await $.get<CandidateResp>(
      "app/extension/listCollectionCandidates",
      { keyword: debouncedSearchText },
    );
    if (!resp.isOk) return;
    const raw = resp.data?.groups || {};
    const next: Record<string, Candidate[]> = {};
    COLLECTION_MEMBER_TYPES.forEach((type) => {
      const list = Array.isArray(raw[type]) ? raw[type] : [];
      next[type] = list
        .map((item) => ({
          id: String(item.id || "").trim(),
          type,
          name: String(item.name || "").trim(),
          description: String(item.description || "").trim(),
          version: String(item.version || "").trim(),
        }))
        .filter((item) => item.id && item.name);
    });
    setGroups(next);
  }, [debouncedSearchText]);

  useEffect(() => {
    void loadCollection();
  }, [loadCollection]);

  useEffect(() => {
    void loadCandidates();
  }, [loadCandidates]);

  const selectedList = useMemo(() => Object.values(selected), [selected]);
  const visibleKeys = useMemo(() => {
    const keys = new Set<string>();
    COLLECTION_MEMBER_TYPES.forEach((type) => {
      (groups[type] || []).forEach((item) => {
        keys.add(memberKey(item.type, item.id));
      });
    });
    return keys;
  }, [groups]);
  const hiddenSelected = selectedList.filter(
    (item) => !visibleKeys.has(memberKey(item.type, item.id)),
  );

  const toggleItem = (item: CollectionItem, checked: boolean) => {
    const key = memberKey(item.type, item.id);
    setSelected((prev) => {
      const next = { ...prev };
      if (checked) {
        next[key] = {
          id: item.id,
          type: item.type,
          name: item.name || item.id,
        };
      } else {
        delete next[key];
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!collectionId || saving) return;
    const nextName = name.trim();
    if (!nextName) {
      message.error(
        i18n.text("extensions.catalog.myCollections.field.name.required"),
      );
      return;
    }
    setSaving(true);
    try {
      const resp = await $.post("app/extension/updateCollection", {
        id: collectionId,
        name: nextName,
        description: description.trim(),
        items: selectedList,
      });
      if (!resp.isOk) {
        message.error(
          resp.message ||
            i18n.text("extensions.catalog.myCollections.save.failed"),
        );
        return;
      }
      message.success(i18n.text("extensions.catalog.myCollections.save.success"));
      dispatch(bumpCollectionsRevision({}));
    } finally {
      setSaving(false);
    }
  };

  const handleBuild = async () => {
    if (!collectionId || building) return;
    if (!name.trim()) {
      message.error(
        i18n.text("extensions.catalog.myCollections.field.name.required"),
      );
      return;
    }
    if (selectedList.length === 0) {
      message.error(i18n.text("extensions.catalog.myCollections.build.empty"));
      return;
    }
    setBuilding(true);
    try {
      const saved = await $.post("app/extension/updateCollection", {
        id: collectionId,
        name: name.trim(),
        description: description.trim(),
        items: selectedList,
      });
      if (!saved.isOk) {
        message.error(
          saved.message ||
            i18n.text("extensions.catalog.myCollections.save.failed"),
        );
        return;
      }
      dispatch(bumpCollectionsRevision({}));
      const resp = await $.post("app/extension/buildCollection", {
        id: collectionId,
      });
      if (!resp.isOk) {
        message.error(
          resp.message || i18n.text("extensions.catalog.myCollections.build.failed"),
        );
        return;
      }
      message.success(i18n.text("extensions.catalog.myCollections.build.success"));
    } finally {
      setBuilding(false);
    }
  };

  const handleDelete = async () => {
    if (!collectionId) return;
    const ok = await $.confirm(
      i18n.text("extensions.catalog.myCollections.delete.title"),
      i18n.text("extensions.catalog.myCollections.delete.confirm", {
        name: name.trim() || collectionId,
      }),
      {
        okText: i18n.text("common.ok"),
        cancelText: i18n.text("common.cancel"),
      },
    );
    if (!ok) return;
    const resp = await $.post("app/extension/deleteCollection", {
      id: collectionId,
    });
    if (!resp.isOk) {
      message.error(resp.message || "error");
      return;
    }
    message.success(i18n.text("extensions.catalog.myCollections.delete.success"));
    dispatch(setActiveCatalogKey("fathub.collections"));
    dispatch(bumpCollectionsRevision({}));
  };

  return (
    <div className={classnames(styles.container)}>
      <div className={styles.toolbar}>
        <Input
          className={styles.nameInput}
          value={name}
          maxLength={80}
          placeholder={i18n.text(
            "extensions.catalog.myCollections.field.name.placeholder",
          )}
          onChange={(e) => setName(e.target.value)}
        />
        <Button loading={saving} onClick={() => void handleSave()}>
          {i18n.text("extensions.catalog.myCollections.save")}
        </Button>
        <Button
          type="primary"
          loading={building}
          onClick={() => void handleBuild()}
        >
          {i18n.text("extensions.catalog.myCollections.build")}
        </Button>
        <Button danger onClick={() => void handleDelete()}>
          {i18n.text("common.delete")}
        </Button>
      </div>
      <ExportDirField
        variant="bar"
        extensionType="collection"
        extensionId={collectionId}
      />
      <div className={styles.body}>
        <Spin spinning={loading}>
          <Input.TextArea
            className={styles.description}
            value={description}
            maxLength={2000}
            rows={2}
            placeholder={i18n.text(
              "extensions.catalog.myCollections.field.description.placeholder",
            )}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className={styles.hint}>
            {i18n.text("extensions.catalog.myCollections.hint")}
          </div>
          <div className={styles.selectedBar}>
            {i18n.text("extensions.catalog.myCollections.selected", {
              count: String(selectedList.length),
            })}
          </div>
          <Input
            className={styles.search}
            allowClear
            prefix={<SearchOutlined />}
            value={searchText}
            placeholder={i18n.text(
              "extensions.catalog.myCollections.search.placeholder",
            )}
            onChange={(e) => setSearchText(e.target.value)}
          />
          {hiddenSelected.length > 0 ? (
            <div className={styles.selectedList}>
              {hiddenSelected.map((item) => (
                <Checkbox
                  key={memberKey(item.type, item.id)}
                  checked
                  onChange={(e) => toggleItem(item, e.target.checked)}
                >
                  <span className={styles.memberName}>{item.name || item.id}</span>
                  <span className={styles.memberType}>
                    {i18n.text(`extensions.collection.type.${item.type}`)}
                  </span>
                </Checkbox>
              ))}
            </div>
          ) : null}
          {COLLECTION_MEMBER_TYPES.map((type) => {
            const list = groups[type] || [];
            if (list.length === 0) return null;
            return (
              <section key={type} className={styles.group}>
                <div className={styles.groupTitle}>
                  {i18n.text(`extensions.collection.type.${type}`)}
                  <span>{list.length}</span>
                </div>
                <div className={styles.groupBody}>
                  {list.map((item) => {
                    const key = memberKey(item.type, item.id);
                    return (
                      <label key={key} className={styles.member}>
                        <Checkbox
                          checked={!!selected[key]}
                          onChange={(e) => toggleItem(item, e.target.checked)}
                        />
                        <span className={styles.memberMain}>
                          <span className={styles.memberName}>{item.name}</span>
                          {item.description ? (
                            <span className={styles.memberDesc}>
                              {item.description}
                            </span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>
            );
          })}
          {COLLECTION_MEMBER_TYPES.every(
            (type) => (groups[type] || []).length === 0,
          ) ? (
            <div className={styles.empty}>
              {i18n.text("extensions.catalog.myCollections.emptyCandidates")}
            </div>
          ) : null}
        </Spin>
      </div>
    </div>
  );
};

export default MyCollection;
