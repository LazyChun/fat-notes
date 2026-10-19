import React, { useEffect, useMemo } from "react";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { FatForm, FatModal } from "components";
import { useI18n, useValid } from "hooks";
import { omit, get, head } from "lodash";
import { onEditDbTableCol } from "reducers/frame/dbSlice";
import { useSafeState } from "ahooks";
import { When } from "react-if";
import { Input, Select, Checkbox, Cascader, Switch } from "antd";
import { dbSource } from "utils";

interface EditStaticColumnModalProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
  editItem?: Db.DbColumn;
  open?: boolean;
  // 关闭弹框
  onClose?: () => void;
}

const EditStaticColumnModal = (props: EditStaticColumnModalProps) => {
  const { editItem, open, onClose, dbTable, dbItem } = props;
  const [form] = FatForm.useForm();
  const dbColumns = dbTable?.columns || [];
  const dbItems = useAppSelector((state) => state.db.items);
  // 数据类型
  const [dataType, setDataType] = useSafeState("");
  // 选择的实体
  const [selectedEntity, setSelectedEntity] = useSafeState<string[]>([]);
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const beEntity = ["number"].includes(editItem?.originalDataType);
  const beTags = ["string"].includes(editItem?.originalDataType);
  const primaryCol = dbColumns.find((item) => item.primary);
  const dataTypeOptions = useMemo(() => {
    if (beEntity) {
      return [
        {
          value: "number",
          label: i18n.text("common.dataType.number"),
        },
        {
          value: "entity",
          label: i18n.text("common.dataType.entity"),
        },
      ];
    }
    if (beTags) {
      return [
        {
          value: "string",
          label: i18n.text("common.dataType.string"),
        },
        {
          value: "tags",
          label: i18n.text("common.dataType.tags"),
        },
      ];
    }
    return [
      {
        value: "string",
        label: i18n.text("common.dataType.string"),
      },
      {
        value: "number",
        label: i18n.text("common.dataType.number"),
      },
      {
        value: "date",
        label: i18n.text("common.dataType.date"),
      },
      {
        value: "boolean",
        label: i18n.text("common.dataType.boolean"),
      },
      {
        value: "entity",
        label: i18n.text("common.dataType.entity"),
      },
      {
        value: "tags",
        label: i18n.text("common.dataType.tags"),
      },
    ];
  }, [i18n.locale, editItem, beEntity, beTags]);
  const displayColOptions = useMemo(() => {
    if (selectedEntity.length === 2) {
      const [dbId, tableId] = selectedEntity;
      const db = dbItems.find((item) => item.id === dbId);
      const table = db?.tables?.find((item) => item.id === tableId);
      const cols =
        table?.columns?.filter(
          (col) => col.name !== (primaryCol.name || "id")
        ) || [];

      if (cols.length) {
        return cols.map((col) => ({
          label: col.name,
          value: col.id,
        }));
      }
      return [];
    }
  }, [selectedEntity, dbItems]);

  useEffect(() => {
    // 弹框未打开时 Form 还没挂上，setFieldValue 会触发 useForm 未连接警告
    if (!open) {
      return;
    }
    form.setFieldValue("displayCol", head(displayColOptions)?.value);
  }, [open, displayColOptions]);
  const hanldeSave = async (value: Db.DbColumn) => {
    const editColumn: Db.DbColumn = {
      ...omit(value, ["displayCol", "entity"]),
      name: value.name,
      dataType: value.dataType,
      id: editItem.id,
    };
    await dispatch(
      onEditDbTableCol({
        ...editColumn,
        dbId: dbItem.id,
        dbTableId: dbTable.id,
        required: ["tags", "entity"].includes(dataType)
          ? false
          : editColumn.required,
        entity: ["tags", "entity"].includes(dataType)
          ? {
              dbId: selectedEntity[0],
              dbTableId: selectedEntity[1],
              targetCol: primaryCol.name || "id",
              displayCol: get(value, "displayCol"),
            }
          : undefined,
      })
    );

    handleClose();
  };

  useEffect(() => {
    if (!open) {
      return;
    }
    form?.setFieldsValue({
      name: editItem?.name,
      dataType: editItem?.dataType,
      required: editItem?.required,
      displayCol: editItem?.entity?.displayCol,
      entity: editItem?.entity
        ? [editItem.entity?.dbId, editItem.entity?.dbTableId]
        : [],
    });
    setDataType(editItem?.dataType);
    if (["tags", "entity"].includes(editItem?.dataType) && editItem.entity) {
      setSelectedEntity([editItem.entity?.dbId, editItem.entity?.dbTableId]);
    }
  }, [open, $.toKey(editItem)]);
  // 关闭弹框
  const handleClose = () => {
    onClose?.();
  };
  return (
    <FatModal
      title={i18n.text("block.dbSource.tableColumn.edit")}
      open={open}
      onCancel={() => handleClose()}
      destroyOnHidden
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      onOk={() => form.submit()}
    >
      <FatForm form={form} onFinish={hanldeSave}>
        <FatForm.Item
          colon={false}
          name={"name"}
          required
          validateFirst={true}
          label={i18n.text("block.dbSource.tableColumn.name")}
        >
          <Input
            placeholder={i18n.text(
              "block.dbSource.tableColumn.name.placeholder"
            )}
            disabled={true}
            maxLength={20}
          />
        </FatForm.Item>
        <FatForm.Item
          colon={false}
          name={"dataType"}
          label={i18n.text("block.dbSource.tableColumn.dataType")}
        >
          <Select
            value={dataType}
            options={dataTypeOptions}
            onSelect={(value) => setDataType(value)}
          />
        </FatForm.Item>

        <When condition={!["entity", "tags"].includes(dataType)}>
          <FatForm.Item
            colon={false}
            name={"required"}
            valuePropName="checked"
            label={i18n.text("block.dbSource.tableColumn.required")}
          >
            <Checkbox disabled={true} />
          </FatForm.Item>
        </When>
        <When condition={["entity", "tags"].includes(dataType)}>
          <FatForm.Item
            colon={false}
            name={"entity"}
            required
            rules={[
              {
                required: true,
                message: i18n.text("common.dbTable.col.entity.emptyError"),
              },
            ]}
            label={i18n.text("common.dbTable.col.entity")}
          >
            <Cascader
              placeholder={i18n.text("common.dbTable.col.entity.placeholder")}
              options={dbSource.getEntityOptions(dbItems)}
              onChange={(value: string[]) => setSelectedEntity(value)}
            />
          </FatForm.Item>
          <FatForm.Item
            colon={false}
            required
            name={"displayCol"}
            rules={[
              {
                required: true,
                message: i18n.text(
                  "common.dbTable.col.entity.displayCol.emptyError"
                ),
              },
            ]}
            label={i18n.text("common.dbTable.col.entity.displayCol")}
          >
            <Select
              options={displayColOptions}
              placeholder={i18n.text(
                "common.dbTable.col.entity.displayCol.placeholder"
              )}
            />
          </FatForm.Item>
        </When>
      </FatForm>
    </FatModal>
  );
};

export default EditStaticColumnModal;
