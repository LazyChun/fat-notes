import React, { useContext, useEffect, useMemo } from "react";
import { Input, Select, Checkbox } from "antd";
import { onEditDsCol } from "reducers/block/dsSlice";
import { BlockContext } from "contexts";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useI18n, useValid } from "hooks";
import { FatForm, FatModal } from "components";
import { RuleObject } from "antd/es/form";
import { StoreValue } from "antd/es/form/interface";

interface EditColModalProps {
  dsTableId: string;
  editItem?: Db.DbsColumn;
  open?: boolean;
  // 关闭弹框
  onClose?: () => void;
}

const EditColModal = (props: EditColModalProps) => {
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
  const dsColumns = dsTable.columns || [];
  const dbCol = dbTable?.columns?.find((c) => c.id === editItem?.dbColumnId);
  const columns = dbTable?.columns || [];
  const dispatch = useAppDispatch();
  const i18n = useI18n();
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
      dataType: dbCol?.dataType,
      required: dbCol?.required,
      colType: editItem?.colType || "dimension",
    });
  }, [open, $.toKey(editItem, dbCol)]);

  // 关闭弹框
  const handleClose = () => {
    onClose?.();
  };

  const hanldeSave = async (value: Db.DbsColumn) => {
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
    dispatch(
      onEditDsCol({
        dsId: dsItem.id,
        dsTableId: dsTableId,
        dsTableColId: editItem.id,
        name: value.name,
        colType: value.colType,
      })
    );

    handleClose();
  };

  return (
    <FatModal
      title={i18n.text("block.dbSource.tableColumn.add")}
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

export default EditColModal;
