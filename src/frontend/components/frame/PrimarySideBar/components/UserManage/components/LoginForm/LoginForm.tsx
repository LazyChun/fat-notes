import React from "react";
import { Modal, Form, Input, Button, message } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { login } from "reducers/auth/authSlice";
import { useI18n } from "hooks";
import { LoginRequest } from "@/models/auth";

interface LoginFormProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: () => void;
  onRegisterClick: () => void;
}

const LoginForm: React.FC<LoginFormProps> = ({
  open,
  onCancel,
  onSuccess,
  onRegisterClick,
}) => {
  const [form] = Form.useForm();
  const dispatch = useAppDispatch();
  const { loading } = useAppSelector((state) => state.auth);
  const i18n = useI18n();

  const handleLogin = async (values: LoginRequest) => {
    try {
      const resultAction = await dispatch(login(values));
      if (login.fulfilled.match(resultAction)) {
        message.success(i18n.text("user.login.success"));
        onSuccess();
      } else {
        message.error(resultAction.payload as string);
      }
    } catch (error) {
      message.error(i18n.text("user.login.fail"));
    }
  };

  return (
    <Modal
      title={i18n.text("user.login.title")}
      open={open}
      onCancel={onCancel}
      footer={null}
      destroyOnClose
    >
      <Form
        form={form}
        style={{ marginTop: 16 }}
        onFinish={handleLogin}
        layout="vertical"
      >
        <Form.Item
          name="email"
          label={i18n.text("user.login.email")}
          rules={[
            { required: true, message: i18n.text("user.form.emailRequired") },
            { type: "email", message: i18n.text("user.form.emailInvalid") },
          ]}
        >
          <Input placeholder={i18n.text("user.login.email")} />
        </Form.Item>
        <Form.Item
          name="password"
          label={i18n.text("user.login.password")}
          rules={[
            {
              required: true,
              message: i18n.text("user.form.passwordRequired"),
            },
          ]}
        >
          <Input.Password placeholder={i18n.text("user.login.password")} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} block>
            {i18n.text("user.login.submit")}
          </Button>
        </Form.Item>
        <div style={{ textAlign: "center" }}>
          {i18n.text("user.login.noAccount")}{" "}
          <a onClick={onRegisterClick}>{i18n.text("user.login.registerNow")}</a>
        </div>
      </Form>
    </Modal>
  );
};

export default LoginForm;
