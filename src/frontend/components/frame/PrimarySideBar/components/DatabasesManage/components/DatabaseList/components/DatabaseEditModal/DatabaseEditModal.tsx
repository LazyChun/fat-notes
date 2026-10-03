import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./DatabaseEditModal.less";
import { Modal, Select, Input, Switch as ASwitch } from "antd";
import { FatForm } from "components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { useI18n, useValid } from "hooks";
import { basic } from "utils";
import { Switch, Case, Default } from "react-if";
import { useSafeState } from "ahooks";
import { onCloseDb, onLoadDatabases } from "reducers/frame/dbSlice";

const DatabaseEditModal = () => {
  const [form] = FatForm.useForm();
  // 国际化
  const i18n = useI18n();
  const editDb = useAppSelector((state) => state.db.editItem);
  const items = useAppSelector((state) => state.db.items);
  const [saveLoading, setSaveLoading] = useSafeState(false);
  // 是否是新建的数据库
  const isNew = basic.isNewId(editDb?.id);
  const dispatch = useAppDispatch();
  const [type, setType] = useSafeState<string>();
  const { name, repeat } = useValid();

  useEffect(() => {
    if (!editDb) {
      setType(undefined);
      return;
    }
    form.setFieldsValue({ ...editDb });
    setType(editDb.dbType);
  }, [editDb, form]);

  const nameValidationRules = useMemo(() => {
    return [
      { required: true, message: i18n.text("db.name.error.empty") },
      { validator: name() },
      {
        validator: repeat(
          items
            .filter((item) => item.id !== editDb?.id)
            .map((item) => item.name),
          i18n.text("db.name.error.repeat"),
        ),
      },
    ];
  }, [i18n.locale, items, editDb?.id]);

  // 保存数据库
  const handleSave = async (value: Db.DbItem) => {
    setSaveLoading(true);
    const resp = await $.post("app/db/saveDatabaseItem", {
      ...editDb,
      ...value,
    });
    if (resp.isOk) {
      $.success(i18n.text("common.save.success"));
      const refreshResp = await $.post("app/db/refreshDbPool");
      if (!refreshResp.isOk) {
        $.error(refreshResp.message);
      }
      dispatch(onLoadDatabases());
      handleClose();
    } else {
      $.error(resp.message);
    }
    setSaveLoading(false);
  };

  // 关闭弹框
  const handleClose = () => {
    dispatch(onCloseDb({}));
    setSaveLoading(false);
  };
  return (
    <Modal
      open={!!editDb}
      title={isNew ? i18n.text("db.new") : i18n.text("db.edit")}
      onOk={() => form.submit()}
      okButtonProps={{ loading: saveLoading }}
      onCancel={() => handleClose()}
    >
      <FatForm
        form={form}
        style={{ marginTop: 24 }}
        onFinish={(value) => handleSave(value)}
      >
        <FatForm.Item
          colon={false}
          name={"name"}
          validateFirst
          rules={nameValidationRules}
          required
          label={i18n.text("db.name")}
        >
          <Input
            disabled={!isNew && type !== "fatsql"}
            maxLength={20}
            placeholder={i18n.text("db.name.placeholder")}
          />
        </FatForm.Item>
        <FatForm.Item
          colon={false}
          name={"dbType"}
          label={i18n.text("db.type")}
        >
          <Select
            disabled={!isNew}
            options={[
              { value: "fatsql", label: i18n.text("block.dbSource.fatsql") },
              { value: "mysql", label: i18n.text("block.dbSource.mysql") },
              { value: "mariadb", label: i18n.text("block.dbSource.mariadb") },
              {
                value: "postgresql",
                label: i18n.text("block.dbSource.postgresql"),
              },
              {
                value: "timescaledb",
                label: i18n.text("block.dbSource.timescaledb"),
              },
            ]}
            onSelect={(value) => setType(value)}
          />
        </FatForm.Item>
        <Switch>
          <Case condition={type === "fatsql"}>
            <FatForm.Item
              colon={false}
              name={"storeInGit"}
              label={i18n.text("db.storeInGit")}
              valuePropName="checked"
            >
              <ASwitch />
            </FatForm.Item>
            <FatForm.Item
              colon={false}
              name={"sqlite3Id"}
              label={i18n.text("db.sqliteId")}
            >
              <Input disabled />
            </FatForm.Item>
          </Case>
          <Default>
            <FatForm.Item
              colon={false}
              name={"dbIp"}
              validateFirst
              required
              rules={[
                { required: true, message: i18n.text("db.ip.error.empty") },
              ]}
              label={i18n.text("db.ip")}
            >
              <Input placeholder={i18n.text("db.ip.placeholder")} />
            </FatForm.Item>
            <FatForm.Item
              colon={false}
              name={"dbPort"}
              required
              validateFirst
              rules={[
                { required: true, message: i18n.text("db.port.error.empty") },
              ]}
              label={i18n.text("db.port")}
            >
              <Input placeholder={i18n.text("db.port.placeholder")} />
            </FatForm.Item>
            <FatForm.Item
              colon={false}
              validateFirst
              required
              name={"dbUsername"}
              label={i18n.text("db.username")}
            >
              <Input placeholder={i18n.text("db.username.placeholder")} />
            </FatForm.Item>
            <FatForm.Item
              colon={false}
              validateFirst
              required
              name={"dbPassword"}
              label={i18n.text("db.username.password")}
            >
              <Input.Password
                placeholder={i18n.text("db.username.password.placeholder")}
              />
            </FatForm.Item>
          </Default>
        </Switch>
      </FatForm>
    </Modal>
  );
};

export default DatabaseEditModal;
