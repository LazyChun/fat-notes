import React, { useContext, useEffect, useMemo } from "react";
import { Input, Select, Checkbox, InputNumber } from "antd";
import { useI18n, useValid } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { BlockContext } from "contexts";
import { FatForm, FatModal, UnitSelector } from "components";
import { RuleObject } from "antd/es/form";
import { StoreValue } from "antd/es/form/interface";
import { onEditDsCol, onAddFatSqlDsCol } from "reducers/block/dsSlice";
import { onLoadDatabases } from "reducers/frame/dbSlice";
import { When } from "react-if";
import { useSafeState } from "ahooks";

interface EditColumnModalProps {
  dsTableId: string;
  editItem?: Db.DbsColumn;
  open?: boolean;
  // 关闭弹框
  onClose?: () => void;
}

interface SaveInput extends Db.DbsColumn {
  dataType: string;
  required?: boolean;
}

const EditColumnModal = (props: EditColumnModalProps) => {
  const { editItem, open, onClose, dsTableId } = props;
  const [form] = FatForm.useForm();
  const { item } = useContext(BlockContext);
  const dsItems = useAppSelector((state) => state.ds.sources);
  const dbItems = useAppSelector((state) => state.db.items);
  const dsItem = dsItems.find(
    (dsItem) => dsItem.id === item?.options?.dbSource?.dsInfo?.id
  );
  const dsTable = dsItem?.tables?.find((t) => t.id === dsTableId);
  const dbItem = dbItems.find((item) => item.id === dsItem?.dbId);
  const dbTable = dbItem?.tables?.find((t) => t.id === dsTable?.dbTableId);
  const dbCol = dbTable?.columns?.find((c) => c.id === editItem?.dbColumnId);
  const columns = dbTable?.columns || [];
  const dsColumns = dsTable.columns || [];
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const isNew = editItem?.id === "new";
  const [colType, setColType] = useSafeState("");
  const [unit, setUnit] = useSafeState<string>();
  const valid = useValid();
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
    ];
  }, [i18n.locale]);

  // 校验名称是否与其他列名重复
  const validateRepeatName = (rule: RuleObject, value: StoreValue) => {
    if (dsTable.privateDbTable) {
      // 数据源是否重复
      const nameExisted = dsColumns.find(
        (item) => item.name === value && item.id !== editItem.id
      );
      const dbNameExisted = columns.find(
        (item) => item.name === value && item.id !== editItem.id
      );
      if (nameExisted) {
        return Promise.reject(
          i18n.text("block.dbSource.dbTableColumn.name.error.repeat")
        );
      }
      if (dbNameExisted) {
        return Promise.reject(
          i18n.text("block.dbSource.tableColumn.name.error.repeat")
        );
      }
    } else {
      // 数据源是否重复
      const nameExisted = dsColumns.find(
        (item) => item.name === value && item.id !== editItem.id
      );
      if (nameExisted) {
        return Promise.reject(
          i18n.text("block.dbSource.dbTableColumn.name.error.repeat")
        );
      }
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
      dataType: isNew ? "string" : dbCol?.dataType,
      required: dbCol?.required,
      colType: editItem?.colType || "dimension",
      precision: editItem?.precision,
    });
    setColType(editItem?.colType || "dimension");
    setUnit(editItem?.unit);
  }, [open, $.toKey(editItem, dbCol, isNew)]);

  // 关闭弹框
  const handleClose = () => {
    onClose?.();
  };

  const hanldeSave = async (value: SaveInput) => {
    if (isNew) {
      await dispatch(
        onAddFatSqlDsCol({
          dsId: dsItem.id,
          dsTableId: dsTableId,
          dsColId: editItem.id,
          name: value.name,
          colType: value.colType,
          dataType: value.dataType,
          required: value.required,
          unit,
          precision: value.precision,
        })
      );
    } else {
      const existedMetricCol = dsColumns.find(
        (c) =>
          c.colType === "metric" &&
          c.id !== editItem.id &&
          value?.colType === "metric"
      );
      if (existedMetricCol) {
        const confirmed = await $.confirm(
          i18n.text("block.dbSource.metricExisted.hint.title"),
          i18n.text("block.dbSource.metricExisted.hint", {
            colName: existedMetricCol.name,
          })
        );
        if (!confirmed) {
          return;
        }
      }
      const existedTimeCol = dsColumns.find(
        (c) =>
          c.colType === "time" &&
          c.id !== editItem.id &&
          value?.colType === "time"
      );
      if (existedTimeCol) {
        const confirmed = await $.confirm(
          i18n.text("block.dbSource.timeExisted.hint.title"),
          i18n.text("block.dbSource.timeExisted.hint", {
            colName: existedMetricCol.name,
          })
        );
        if (!confirmed) {
          return;
        }
      }
      await dispatch(
        onEditDsCol({
          dsId: dsItem.id,
          dsTableId: dsTableId,
          dsTableColId: editItem.id,
          name: value.name,
          colType: value.colType,
          unit,
          precision: value.precision,
        })
      );
    }
    dispatch(onLoadDatabases());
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
          validateFirst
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
          name={"colType"}
          label={i18n.text("block.dbSource.tableColumn.colType")}
        >
          <Select
            onSelect={(v) => setColType(v)}
            options={[
              dbCol?.dataType === "number"
                ? {
                    label: i18n.text("block.dbSource.tableColumn.metric"),
                    value: "metric",
                  }
                : undefined,
              {
                label: i18n.text("block.dbSource.tableColumn.dimension"),
                value: "dimension",
              },
              dbCol?.dataType === "date"
                ? {
                    label: i18n.text("block.dbSource.tableColumn.time"),
                    value: "time",
                  }
                : undefined,
            ].filter((item) => item)}
          />
        </FatForm.Item>
        <FatForm.Item
          colon={false}
          name={"dataType"}
          label={i18n.text("block.dbSource.tableColumn.dataType")}
        >
          <Select
            disabled={!dsTable?.privateDbTable}
            options={dataTypeOptions}
          />
        </FatForm.Item>
        <When condition={colType === "metric"}>
          <FatForm.Item label={i18n.text("common.unit")}>
            <UnitSelector
              placeholder={i18n.text("common.unit.placeholder")}
              value={unit}
              onSelect={(v) => setUnit(v)}
            />
          </FatForm.Item>
          <FatForm.Item
            name={"precision"}
            label={i18n.text("dbSource.precision")}
          >
            <InputNumber
              style={{ minWidth: 120 }}
              placeholder={i18n.text("common.precision.placeholder")}
              precision={0}
              max={10}
              min={0}
              maxLength={1}
              decimalSeparator={""}
            />
          </FatForm.Item>
        </When>
        <FatForm.Item
          colon={false}
          name={"required"}
          valuePropName="checked"
          label={i18n.text("block.dbSource.tableColumn.required")}
        >
          <Checkbox disabled={!dsTable?.privateDbTable} />
        </FatForm.Item>
      </FatForm>
    </FatModal>
  );
};

export default EditColumnModal;
