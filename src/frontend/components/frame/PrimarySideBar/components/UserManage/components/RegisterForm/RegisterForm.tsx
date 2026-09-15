import React from "react";
import { Modal, Form, Input, Button, message } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { register, sendVerificationCode } from "reducers/auth/authSlice";
import { useI18n } from "hooks";
import { RegisterRequest } from "@/models/auth";

interface RegisterFormProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: () => void;
  onLoginClick: () => void;
}

const RegisterForm: React.FC<RegisterFormProps> = ({
  open,
  onCancel,
  onSuccess,
  onLoginClick,
}) => {
  const [form] = Form.useForm();
  const dispatch = useAppDispatch();
  const { loading } = useAppSelector((state) => state.auth);
  const i18n = useI18n();
  const [countdown, setCountdown] = React.useState(0);
  const [sending, setSending] = React.useState(false);
  const timerRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleSendCode = async () => {
    try {
      await form.validateFields(["email"]);
      const email = form.getFieldValue("email");

      setSending(true);
      const resultAction = await dispatch(sendVerificationCode({ email }));
      setSending(false);

      if (sendVerificationCode.fulfilled.match(resultAction)) {
        message.success(i18n.text("user.register.sendSuccess"));
        setCountdown(60);
        timerRef.current = setInterval(() => {
          setCountdown((prev) => {
            if (prev <= 1) {
              if (timerRef.current) clearInterval(timerRef.current);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      } else {
        message.error(resultAction.payload as string);
      }
    } catch (error: any) {
      setSending(false);
      if (error.errorFields) return;
      message.error(i18n.text("common.error.unknown"));
    }
  };

  const handleRegister = async (values: RegisterRequest) => {
    try {
      const resultAction = await dispatch(register(values));
      if (register.fulfilled.match(resultAction)) {
        message.success(i18n.text("user.register.success"));
        onSuccess();
      } else {
        message.error(resultAction.payload as string);
      }
    } catch (error) {
      message.error(i18n.text("user.register.fail"));
    }
  };

  return (
    <Modal
      title={i18n.text("user.register.title")}
      open={open}
      onCancel={onCancel}
      footer={null}
      destroyOnClose
    >
      <Form
        form={form}
        style={{ marginTop: 16 }}
        onFinish={handleRegister}
        layout="vertical"
      >
        <Form.Item
          name="username"
          label={i18n.text("user.register.username")}
          rules={[
            {
              required: true,
              message: i18n.text("user.form.usernameRequired"),
            },
            {
              pattern: /^[^\u4e00-\u9fa5]+$/,
              message: i18n.text("user.form.usernameFormat"),
            },
          ]}
        >
          <Input placeholder={i18n.text("user.register.username")} />
        </Form.Item>
        <Form.Item
          name="email"
          label={i18n.text("user.register.email")}
          rules={[
            { required: true, message: i18n.text("user.form.emailRequired") },
            { type: "email", message: i18n.text("user.form.emailInvalid") },
          ]}
        >
          <Input placeholder={i18n.text("user.register.email")} />
        </Form.Item>
        <Form.Item
          name="password"
          label={i18n.text("user.register.password")}
          rules={[
            {
              required: true,
              message: i18n.text("user.form.passwordRequired"),
            },
            {
              pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d\W]{6,}$/,
              message: i18n.text("user.form.passwordFormat"),
            },
          ]}
        >
          <Input.Password placeholder={i18n.text("user.register.password")} />
        </Form.Item>
        <Form.Item label={i18n.text("user.register.verificationCode")} required>
          <div style={{ display: "flex", gap: "8px" }}>
            <Form.Item
              name="verification_code"
              noStyle
              rules={[
                {
                  required: true,
                  message: i18n.text("user.form.verificationCodeRequired"),
                },
              ]}
            >
              <Input
                placeholder={i18n.text("user.register.verificationCode")}
              />
            </Form.Item>
            <Button
              onClick={handleSendCode}
              disabled={countdown > 0}
              loading={sending}
            >
              {countdown > 0
                ? `${countdown}s`
                : i18n.text("user.register.getVerificationCode")}
            </Button>
          </div>
        </Form.Item>
        <Form.Item style={{ marginTop: 16 }}>
          <Button type="primary" htmlType="submit" loading={loading} block>
            {i18n.text("user.register.submit")}
          </Button>
        </Form.Item>
        <div style={{ textAlign: "center" }}>
          {i18n.text("user.register.hasAccount")}{" "}
          <a onClick={onLoginClick}>{i18n.text("user.register.loginNow")}</a>
        </div>
      </Form>
    </Modal>
  );
};

export default RegisterForm;
