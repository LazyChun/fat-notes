import React, { useMemo } from "react";
import styles from "./AddMenuButton.less";
import { PlusOutlined } from "@ant-design/icons";
import { Modal, Input, InputNumber } from "antd";
import { FatForm, I18nTextSelector } from "components";
import { useI18n } from "hooks";
import { minBy } from "lodash";
import { useSafeState } from "ahooks";

type AddMenuFormValue = {
  id: string;
  name: string;
  sortingWeight: number;
};

interface AddMenuButtonProps {
  menus: FrameState.Menu[];
  onAddMenu: (menu: FrameState.Menu) => void;
}

const AddMenuButton = (props: AddMenuButtonProps) => {
  const { menus, onAddMenu } = props;
  const i18n = useI18n();
  const [open, setOpen] = useSafeState(false);
  const [form] = FatForm.useForm();

  const defaultSortingWeight = useMemo(() => {
    const min = minBy(menus, (m) => m.sortingWeight || 0)?.sortingWeight || 0;
    return min - 10;
  }, [menus]);

  const handleOpen = () => {
    setOpen(true);
    form.setFieldsValue({
      id: "",
      name: "",
      sortingWeight: defaultSortingWeight,
    });
  };

  const handleClose = () => {
    setOpen(false);
    form.resetFields();
  };

  const handleSubmit = (value: AddMenuFormValue) => {
    const menuId = String(value.id || "").trim();
    const menuName = String(value.name || "").trim();
    const sortingWeight = Number(value.sortingWeight);
    const menu: FrameState.Menu = {
      id: menuId,
      name: menuName,
      sortingWeight,
      items: [],
    };
    onAddMenu(menu);
    handleClose();
  };

  return (
    <>
      <div className={styles.btn} onClick={handleOpen}>
        <PlusOutlined />
      </div>
      <Modal
        open={open}
        title={i18n.text("block.menuBar.addMenu.title")}
        onOk={() => form.submit()}
        onCancel={handleClose}
      >
        <FatForm
          form={form}
          style={{ marginTop: 24 }}
          onFinish={(value) => handleSubmit(value)}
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
                  if (menus.some((m) => m.id === id)) {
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

export default AddMenuButton;
