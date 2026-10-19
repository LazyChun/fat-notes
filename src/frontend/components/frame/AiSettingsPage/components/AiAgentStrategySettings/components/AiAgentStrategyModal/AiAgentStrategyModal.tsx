import React, { useEffect } from "react";
import { Form, Input, InputNumber, Modal, Select } from "antd";
import { useI18n } from "hooks";
import type { AgentStrategyItem } from "reducers/settings/aiSlice";

interface AiAgentStrategyModalProps {
  open: boolean;
  item: AgentStrategyItem | null;
  onCancel: () => void;
  onSubmit: (item: AgentStrategyItem) => void;
}

const AiAgentStrategyModal = (props: AiAgentStrategyModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;

  const title = isEdit
    ? i18n.text("ai.settings.edit.agentStrategy")
    : i18n.text("ai.settings.add.agentStrategy");

  useEffect(() => {
    if (!open) return;
    const it = item || null;
    form.setFieldsValue({
      id: it?.id,
      name: it?.name || "",
      maxIterations: it?.maxIterations ?? null,
      toolChoiceStrategy: it?.toolChoiceStrategy ?? undefined,
      taskDecomposition: it?.taskDecomposition ?? undefined,
      resultProcessing: it?.resultProcessing ?? undefined,
      terminationConditions: it?.terminationConditions ?? [],
    });
  }, [form, item, open]);

  return (
    <Modal
      open={open}
      title={title}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      onCancel={onCancel}
      onOk={async () => {
        const values = await form.validateFields();
        const terminationConditions = Array.isArray(values.terminationConditions)
          ? (values.terminationConditions as string[])
          : [];
        const payload: AgentStrategyItem = {
          id: isEdit ? (values.id as string) : "new",
          name: values.name as string,
          maxIterations:
            values.maxIterations === null || values.maxIterations === undefined
              ? undefined
              : (values.maxIterations as number),
          toolChoiceStrategy: (values.toolChoiceStrategy as
            | AI.ToolChoiceStrategy
            | undefined) || undefined,
          taskDecomposition: (values.taskDecomposition as
            | AI.TaskDecompositionStrategy
            | undefined) || undefined,
          resultProcessing: (values.resultProcessing as
            | AI.ResultProcessingStrategy
            | undefined) || undefined,
          terminationConditions:
            terminationConditions.length > 0
              ? (terminationConditions as AI.TerminationCondition[])
              : undefined,
        };
        onSubmit(payload);
      }}
      destroyOnHidden={true}
      mask={{ closable: false }}
    >
      <Form form={form} layout="vertical">
        <Form.Item name="id" hidden={true}>
          <Input />
        </Form.Item>

        <Form.Item
          name="name"
          label={i18n.text("ai.settings.form.name")}
          rules={[
            {
              required: true,
              message: i18n.text("ai.settings.form.name.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("ai.settings.form.name.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="maxIterations"
          label={i18n.text("ai.agentStrategy.field.maxIterations")}
        >
          <InputNumber
            style={{ width: "100%" }}
            min={1}
            max={50}
            precision={0}
            placeholder={i18n.text("ai.agentStrategy.field.maxIterations.placeholder")}
          />
        </Form.Item>

        <Form.Item
          name="toolChoiceStrategy"
          label={i18n.text("ai.agentStrategy.field.toolChoiceStrategy")}
        >
          <Select
            allowClear={true}
            placeholder={i18n.text(
              "ai.agentStrategy.field.toolChoiceStrategy.placeholder",
            )}
            options={[
              {
                value: "sequential",
                label: i18n.text("ai.agentStrategy.option.toolChoice.sequential"),
              },
              {
                value: "best_match",
                label: i18n.text("ai.agentStrategy.option.toolChoice.best_match"),
              },
              {
                value: "parallel",
                label: i18n.text("ai.agentStrategy.option.toolChoice.parallel"),
              },
            ]}
          />
        </Form.Item>

        <Form.Item
          name="taskDecomposition"
          label={i18n.text("ai.agentStrategy.field.taskDecomposition")}
        >
          <Select
            allowClear={true}
            placeholder={i18n.text(
              "ai.agentStrategy.field.taskDecomposition.placeholder",
            )}
            options={[
              {
                value: "none",
                label: i18n.text("ai.agentStrategy.option.taskDecomposition.none"),
              },
              {
                value: "auto",
                label: i18n.text("ai.agentStrategy.option.taskDecomposition.auto"),
              },
            ]}
          />
        </Form.Item>

        <Form.Item
          name="resultProcessing"
          label={i18n.text("ai.agentStrategy.field.resultProcessing")}
        >
          <Select
            allowClear={true}
            placeholder={i18n.text(
              "ai.agentStrategy.field.resultProcessing.placeholder",
            )}
            options={[
              {
                value: "direct",
                label: i18n.text("ai.agentStrategy.option.resultProcessing.direct"),
              },
              {
                value: "summary",
                label: i18n.text("ai.agentStrategy.option.resultProcessing.summary"),
              },
            ]}
          />
        </Form.Item>

        <Form.Item
          name="terminationConditions"
          label={i18n.text("ai.agentStrategy.field.terminationConditions")}
        >
          <Select
            mode="multiple"
            allowClear={true}
            placeholder={i18n.text(
              "ai.agentStrategy.field.terminationConditions.placeholder",
            )}
            options={[
              {
                value: "task_completed",
                label: i18n.text("ai.agentStrategy.option.termination.task_completed"),
              },
              {
                value: "no_tools",
                label: i18n.text("ai.agentStrategy.option.termination.no_tools"),
              },
              {
                value: "max_iterations",
                label: i18n.text("ai.agentStrategy.option.termination.max_iterations"),
              },
            ]}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AiAgentStrategyModal;

