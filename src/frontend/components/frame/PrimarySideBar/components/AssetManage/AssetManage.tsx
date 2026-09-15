import React, { useEffect, useState, useMemo } from "react";
import styles from "./AssetManage.less";
import classnames from "classnames";
import { useI18n } from "hooks";
import { Modal, Form } from "antd";
import { LevelTree } from "components";
import { useDispatch } from "react-redux";
import {
  setActiveAssetCategory,
  fetchAssetCategories,
  deleteAssetCategory,
  saveAssetCategory,
  setCategories,
} from "reducers/asset/assetSlice";
import { useAppSelector } from "reducers/store";
import {
  AssetManageHeader,
  AssetCategoryItem,
  AssetCategoryModal,
} from "./components";

interface AssetManageProps {}

const AssetManage = (props: AssetManageProps) => {
  const i18n = useI18n();
  const dispatch = useDispatch();
  const [categories, setLocalCategories] = useState<Asset.Category[]>([]);
  const activeCategory = useAppSelector(
    (state) => state.asset.activeAssetCategory,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [parentId, setParentId] = useState<string | null>(null);

  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([]);

  const fetchCategories = async () => {
    const res = await fetchAssetCategories();
    if (res.isOk) {
      setLocalCategories(res.data || []);
      dispatch(setCategories(res.data || []));
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    if (categories.length > 0) {
      if (!activeCategory || !categories.find((c) => c.id === activeCategory)) {
        const firstId =
          categories.filter((c) => !c.parentId)[0]?.id || categories[0].id;
        dispatch(setActiveAssetCategory(firstId));
      }
    } else if (activeCategory) {
      dispatch(setActiveAssetCategory(null));
    }
  }, [categories, activeCategory, dispatch]);

  const handleCreate = (pid?: string | React.MouseEvent) => {
    setEditingId(null);
    setParentId(typeof pid === "string" ? pid : null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleEdit = (category: any) => {
    setEditingId(category.id);
    setParentId(category.parentId || null);
    form.setFieldsValue({
      name: category.name,
      description: category.description,
      target_folder: category.target_folder || "",
      tags: category.tags || [],
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    Modal.confirm({
      title: i18n.text("common.confirm.delete"),
      onOk: async () => {
        const res = await deleteAssetCategory(id);
        if (res.isOk) {
          fetchCategories();
        }
      },
    });
  };

  const handleSelectFolder = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFolder/${winUid}`);
      if (result.isOk && result.data?.path) {
        form.setFieldsValue({ target_folder: result.data.path });
      }
    } catch (error) {
      console.error(i18n.text("common.asset.selectFolder.failed"), error);
    }
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload = {
      id: editingId,
      parentId,
      name: values.name,
      description: values.description,
      target_folder: values.target_folder,
      tags: values.tags,
    };
    const res = await saveAssetCategory(payload);
    if (res.isOk) {
      setIsModalOpen(false);
      await fetchCategories();
      if (res.data?.id) {
        dispatch(setActiveAssetCategory(res.data.id));
      }
    }
  };

  const buildTree = (
    cats: Asset.Category[],
    pid?: string,
  ): FatNode.DataNode[] => {
    return cats
      .filter((c) => (pid ? c.parentId === pid : !c.parentId))
      .map((cat) => {
        const children = buildTree(cats, cat.id);
        return {
          id: cat.id,
          key: cat.id,
          isLeaf: children.length === 0,
          title: (
            <AssetCategoryItem
              category={cat}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onAddChild={() => handleCreate(cat.id)}
            />
          ),
          children,
        };
      });
  };

  const treeData = useMemo(() => {
    return buildTree(categories);
  }, [categories]);

  return (
    <div className={classnames(styles.container)}>
      <AssetManageHeader onCreate={handleCreate} />
      <div className={styles.content}>
        <LevelTree
          treeData={treeData}
          showLine={false}
          activeKey={activeCategory || undefined}
          expandedKeys={expandedKeys}
          onExpand={(keys) => {
            setExpandedKeys(keys);
          }}
          onSelect={(keys, info) => {
            if (keys.length > 0) {
              dispatch(setActiveAssetCategory(keys[0] as string));
            } else {
              dispatch(setActiveAssetCategory(null));
            }

            // Allow click to expand/collapse
            const key = info.node.key;
            const node = info.node as any;
            if (node.children && node.children.length > 0) {
              setExpandedKeys((prev) =>
                prev.includes(key)
                  ? prev.filter((k) => k !== key)
                  : [...prev, key],
              );
            }
          }}
        />
      </div>

      <AssetCategoryModal
        visible={isModalOpen}
        editingId={editingId}
        form={form}
        onCancel={() => setIsModalOpen(false)}
        onOk={handleSave}
        onSelectFolder={handleSelectFolder}
      />
    </div>
  );
};

export default AssetManage;
