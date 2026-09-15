import React from "react";
import { Button } from "antd";
import styles from "./LoginButtons.less";
import { useI18n } from "hooks";

interface LoginButtonsProps {
  onLoginClick: () => void;
  onRegisterClick: () => void;
}

const LoginButtons: React.FC<LoginButtonsProps> = ({
  onLoginClick,
  onRegisterClick,
}) => {
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <Button type="primary" block onClick={onLoginClick}>
        {i18n.text("user.login.submit")}
      </Button>
      <Button block onClick={onRegisterClick}>
        {i18n.text("user.register.submit")}
      </Button>
    </div>
  );
};

export default LoginButtons;
