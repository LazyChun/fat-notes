import React from "react";
import styles from "./MenuHeader.less";
import classNames from "classnames";
import { useI18n } from "hooks";
import { AddMenuButton } from "./components";
import { Dropdown, Modal, Input, InputNumber } from "antd";
import {
  EditOutlined,
  DeleteOutlined,
  EllipsisOutlined,
} from "@ant-design/icons";
import { FatForm, I18nTextSelector, Tip } from "components";
import { useSafeState } from "ahooks";

type EditMenuFormValue = {
  id: string;
  name: string;
  sortingWeight: number;
};

interface MenuHeaderProps {
  menus: FrameState.Menu[];
  customMenuIds: string[];
  activeMenuId: string;
  onChangeActiveMenuId: (menuId: string) => void;
  onAddMenu: (menu: FrameState.Menu) => void;
  onEditMenu: (oldMenuId: string, menu: FrameState.Menu) => void;
  onDeleteMenu: (menuId: string) => void;
}

const MenuHeader = (props: MenuHeaderProps) => {
  const {
    menus,
    customMenuIds,
    activeMenuId,
    onChangeActiveMenuId,
    onAddMenu,
    onEditMenu,
    onDeleteMenu,
  } = props;
  const i18n = useI18n();
  const [editOpen, setEditOpen] = useSafeState(false);
  const [editTargetId, setEditTargetId] = useSafeState<string>("");
  const [form] = FatForm.useForm();

  const handleOpenEdit = (menu: FrameState.Menu) => {
    setEditTargetId(menu.id);
    setEditOpen(true);
    form.setFieldsValue({
      id: menu.id,
      name: String(menu.name || ""),
      sortingWeight: Number(menu.sortingWeight || 0),
    });
  };

  const handleCloseEdit = () => {
    setEditOpen(false);
    setEditTargetId("");
    form.resetFields();
  };

  const handleSubmitEdit = (value: EditMenuFormValue) => {
    const oldMenuId = editTargetId;
    const menuId = String(value.id || "").trim();
    const menuName = String(value.name || "").trim();
    const sortingWeight = Number(value.sortingWeight);
    const nextMenu: FrameState.Menu = {
      id: menuId,
      name: menuName,
      sortingWeight,
      items: [],
    };
    onEditMenu(oldMenuId, nextMenu);
    handleCloseEdit();
  };

  return (
    <>
      <div className={styles.container}>
        <div className={styles.menus}>
          {(menus || []).map((m) => {
            const active = m.id === activeMenuId;
            const isCustom = customMenuIds.includes(m.id);
            return (
              <Tip
                key={m.id}
                type="tooltip"
                text={
                  m.sortingWeight !== undefined
                    ? `${i18n.text("block.menuBar.addMenu.sortingWeight")}: ${m.sortingWeight}`
                    : undefined
                }
                noTipWhen={m.sortingWeight === undefined}
              >
                <div
                  className={classNames(styles.btn, {
                    [styles.active]: active,
                  })}
                  onClick={() => onChangeActiveMenuId(m.id)}
                >
                  <span className={styles.label}>{i18n.text(m.name)}</span>
                  {isCustom && (
                    <Dropdown
                      trigger={["click"]}
                      menu={{
                        items: [
                          {
                            key: "edit",
                            icon: <EditOutlined />,
                            label: i18n.text("block.menuBar.menu.edit"),
                            onClick: () => handleOpenEdit(m),
                          },
                          {
                            key: "delete",
                            icon: <DeleteOutlined />,
                            label: i18n.text("block.menuBar.menu.delete"),
                            onClick: () => {
                              Modal.confirm({
                                title: i18n.text(
                                  "block.menuBar.menu.delete.title",
                                ),
                                content: i18n.text(
                                  "block.menuBar.menu.delete.content",
                                ),
                                okText: i18n.text("common.delete"),
                                cancelText: i18n.text("common.cancel"),
                                onOk: () => onDeleteMenu(m.id),
                              });
                            },
                          },
                        ],
                      }}
                    >
                      <span
                        className={styles.more}
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                      >
                        <EllipsisOutlined />
                      </span>
                    </Dropdown>
                  )}
                </div>
              </Tip>
            );
          })}
        </div>
        <AddMenuButton menus={menus} onAddMenu={onAddMenu} />
      </div>

      <Modal
        open={editOpen}
        title={i18n.text("block.menuBar.editMenu.title")}
        onOk={() => form.submit()}
        onCancel={handleCloseEdit}
      >
        <FatForm
          form={form}
          style={{ marginTop: 24 }}
          onFinish={(value) => handleSubmitEdit(value)}
        >
          <FatForm.Item
            colon={false}
            name={"id"}
            required
            rules={[
              {
                required: true,
                message: i18n.text("block.menuBar.addMenu.id.required"),
              },
              {
                validator: async (_, v) => {
                  const id = String(v || "").trim();
                  if (!id) return Promise.resolve();
                  const duplicated = (menus || []).some((m) => {
                    if (m.id === editTargetId) return false;
                    return m.id === id;
                  });
                  if (duplicated) {
                    return Promise.reject(
                      new Error(
                        i18n.text("block.menuBar.addMenu.id.duplicate"),
                      ),
                    );
                  }
                  return Promise.resolve();
                },
              },
            ]}
            label={i18n.text("block.menuBar.addMenu.id")}
          >
            <Input
              placeholder={i18n.text("block.menuBar.addMenu.id.placeholder")}
            />
          </FatForm.Item>
          <FatForm.Item
            colon={false}
            name={"name"}
            required
            rules={[
              {
                required: true,
                message: i18n.text("block.menuBar.addMenu.name.required"),
              },
            ]}
            label={i18n.text("block.menuBar.addMenu.name")}
          >
            <I18nTextSelector
              placeholderTextId={"block.menuBar.addMenu.name.placeholder"}
            />
          </FatForm.Item>
          <FatForm.Item
            colon={false}
            name={"sortingWeight"}
            required
            rules={[
              {
                required: true,
                message: i18n.text(
                  "block.menuBar.addMenu.sortingWeight.required",
                ),
              },
            ]}
            label={i18n.text("block.menuBar.addMenu.sortingWeight")}
          >
            <InputNumber
              style={{ width: "100%" }}
              placeholder={i18n.text(
                "block.menuBar.addMenu.sortingWeight.placeholder",
              )}
            />
          </FatForm.Item>
        </FatForm>
      </Modal>
    </>
  );
};

export default MenuHeader;
