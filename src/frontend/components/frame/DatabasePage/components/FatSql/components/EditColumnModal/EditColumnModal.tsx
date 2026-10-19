import React, { useEffect, useMemo } from "react";
import { Input, Select, Checkbox, Cascader } from "antd";
import { useI18n, useValid } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { FatForm, FatModal } from "components";
import { basic, dbSource } from "utils";
import { get, head, omit } from "lodash";
import { RuleObject } from "antd/es/form";
import { StoreValue } from "antd/es/form/interface";
import { onAddDbTableCol, onEditDbTableCol } from "reducers/frame/dbSlice";
import { When } from "react-if";
import { useSafeState } from "ahooks";

interface EditColumnModalProps {
  dbTable: Db.DbTable;
  dbItem: Db.DbItem;
  editItem?: Db.DbColumn;
  open?: boolean;
  // 关闭弹框
  onClose?: () => void;
}

const EditColumnModal = (props: EditColumnModalProps) => {
  const { editItem, open, onClose, dbTable, dbItem } = props;
  const [form] = FatForm.useForm();
  // 所有tables

  const columns = dbTable?.columns || [];
  const dbItems = useAppSelector((state) => state.db.items);
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const isNew = editItem?.id === "new";
  const valid = useValid();
  // 数据类型
  const [dataType, setDataType] = useSafeState("");
  // 选择的实体
  const [selectedEntity, setSelectedEntity] = useSafeState<string[]>([]);

  const dataTypeOptions = useMemo(() => {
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
  }, [i18n.locale]);

  // 校验名称是否与其他列名重复
  const validateRepeatName = (rule: RuleObject, value: StoreValue) => {
    const nameExisted = columns.find(
      (item) => item.name === value && item.id !== editItem.id
    );
    if (nameExisted) {
      return Promise.reject(
        i18n.text("block.dbSource.tableColumn.name.error.repeat")
      );
    }
    return Promise.resolve();
  };

  useEffect(() => {
    // 弹框未打开时 Form 还没挂上，setFieldsValue 会触发 useForm 未连接警告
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
  const displayColOptions = useMemo(() => {
    if (selectedEntity.length === 2) {
      const [dbId, tableId] = selectedEntity;
      const db = dbItems.find((item) => item.id === dbId);
      const table = db?.tables?.find((item) => item.id === tableId);
      const cols = table?.columns?.filter((col) => col.name !== "ID") || [];

      if (cols.length) {
        form.setFieldValue("displayCol", head(cols)?.id);
        return cols.map((col) => ({
          label: col.name,
          value: col.id,
        }));
      }
      return [];
    }
  }, [selectedEntity, dbItems]);

  const hanldeSave = async (value: Db.DbColumn) => {
    if (isNew) {
      const newColumn: Db.DbColumn = {
        ...omit(value, ["displayCol", "entity"]),
        name: value.name,
        dataType: value.dataType,
        id: basic.uuid(),
      };
      await dispatch(
        onAddDbTableCol(
          ["tags", "entity"].includes(dataType)
            ? {
                ...newColumn,
                dbId: dbItem.id,
                dbTableId: dbTable.id,
                id: newColumn.id,
                required: false,
                entity: {
                  dbId: selectedEntity[0],
                  dbTableId: selectedEntity[1],
                  targetCol: "ID",
                  displayCol: get(value, "displayCol"),
                },
              }
            : {
                ...newColumn,
                dbId: dbItem.id,
                dbTableId: dbTable.id,
              }
        )
      );
    } else {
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
                targetCol: "ID",
                displayCol: get(value, "displayCol"),
              }
            : undefined,
        })
      );
    }

    handleClose();
  };

  return (
    <FatModal
      title={
        isNew
          ? i18n.text("block.dbSource.tableColumn.add")
          : i18n.text("block.dbSource.tableColumn.edit")
      }
      destroyOnHidden
      open={open}
      onCancel={() => handleClose()}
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
          rules={[
            {
              required: true,
              message: i18n.text(
                "block.dbSource.tableColumn.name.error.empty"
              ),
            },
            {
              validator: validateRepeatName,
            },
            { validator: valid.name() },
          ]}
          label={i18n.text("block.dbSource.tableColumn.name")}
        >
          <Input
            placeholder={i18n.text(
              "block.dbSource.tableColumn.name.placeholder"
            )}
            maxLength={20}
          />
        </FatForm.Item>
        <FatForm.Item
          colon={false}
          name={"dataType"}
          label={i18n.text("block.dbSource.tableColumn.dataType")}
        >
          <Select
            disabled={!isNew}
            onSelect={(value) => setDataType(value)}
            options={dataTypeOptions}
          />
        </FatForm.Item>
        <When condition={!["entity", "tags"].includes(dataType)}>
          <FatForm.Item
            colon={false}
            name={"required"}
            valuePropName="checked"
            label={i18n.text("block.dbSource.tableColumn.required")}
          >
            <Checkbox disabled={!isNew} />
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
              disabled={!isNew}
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
              disabled={!isNew}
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

export default EditColumnModal;
