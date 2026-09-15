import React, { useEffect } from "react";
import { Modal, Form, Input, Switch } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import {
  onAddScheduleRule,
  onUpdateScheduleRule,
  ScheduleRule,
} from "reducers/run/runSlice";
import styles from "./ScheduleRuleModal.less";
import { FatForm, CronSelector, CronSecondSelector } from "components";

interface ScheduleRuleModalProps {
  open: boolean;
  onClose: () => void;
  boardId: string;
  boardName?: string;
  editRule?: ScheduleRule | null;
}

const ScheduleRuleModal: React.FC<ScheduleRuleModalProps> = (props) => {
  const { open, onClose, boardId, boardName, editRule } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [form] = Form.useForm();

  const isEdit = !!editRule;

  useEffect(() => {
    if (open) {
      if (editRule) {
        form.setFieldsValue({
          name: editRule.name,
          cronExpr: editRule.cron_expr,
          enabled: editRule.enabled,
        });
      } else {
        form.resetFields();
        form.setFieldsValue({ enabled: true });
      }
    }
  }, [open, editRule, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      if (isEdit && editRule) {
        await dispatch(
          onUpdateScheduleRule({
            id: editRule.id,
            name: values.name,
            cronExpr: values.cronExpr,
            enabled: values.enabled,
          }),
        );
      } else {
        await dispatch(
          onAddScheduleRule({
            boardId,
            boardName: boardName || "",
            name: values.name,
            cronExpr: values.cronExpr,
            enabled: values.enabled,
          }),
        );
      }
      onClose();
    } catch (e) {
      // validation failed
    }
  };

  return (
    <Modal
      open={open}
      title={
        isEdit
          ? i18n.text("run.schedule.modal.edit")
          : i18n.text("run.schedule.modal.add")
      }
      onOk={handleOk}
      onCancel={onClose}
      destroyOnHidden={true}
      className={styles.scheduleRuleModal}
    >
      <FatForm
        form={form}
        style={{ marginTop: 24 }}
        initialValues={{ enabled: true }}
      >
        <FatForm.Item
          name="name"
          label={i18n.text("run.schedule.name")}
          rules={[
            {
              required: true,
              message: i18n.text("run.schedule.name.placeholder"),
            },
          ]}
        >
          <Input placeholder={i18n.text("run.schedule.name.placeholder")} />
        </FatForm.Item>
        <FatForm.Item
          name="cronExpr"
          label={i18n.text("run.schedule.cronExpr")}
          rules={[
            {
              required: true,
              message: i18n.text("run.schedule.cronExpr.placeholder"),
            },
          ]}
          extra={i18n.text("run.schedule.cronExpr.help")}
          className={styles.cronSelectorItem}
        >
          <CronSelector
            showTextInput
            value={form.getFieldValue("cronExpr")}
            inputPostion="top"
            onChange={(v) => form.setFieldsValue({ cronExpr: v })}
            allowClear={false}
            clearButton={false}
          />
        </FatForm.Item>

        <FatForm.Item
          name="enabled"
          label={i18n.text("run.schedule.enabled")}
          valuePropName="checked"
        >
          <Switch />
        </FatForm.Item>
      </FatForm>
    </Modal>
  );
};

export default ScheduleRuleModal;
