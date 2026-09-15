import React, { useState, useEffect } from "react";
import styles from "./UserManage.less";
import {
  LoginButtons,
  UserManageHeader,
  LoginForm,
  RegisterForm,
} from "./components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { restoreSession, logout } from "reducers/auth/authSlice";
import { setActiveTab, type UserTabType } from "reducers/user/userSlice";
import { Menu } from "antd";
import {
  UserOutlined,
  TeamOutlined,
  LogoutOutlined,
  FileTextOutlined,
  MailOutlined,
} from "@ant-design/icons";

const UserManage = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { isLoggedIn, user } = useAppSelector((state) => state.auth);
  const activeTab = useAppSelector((state) => state.user.activeTab);

  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      dispatch(restoreSession());
    }
  }, [dispatch, user]);

  const handleLoginSuccess = () => {
    setIsLoginOpen(false);
  };

  const handleRegisterSuccess = () => {
    setIsRegisterOpen(false);
    // setIsLoginOpen(true); // Don't open login modal as we auto-login now
  };

  const handleLogout = async () => {
    const confirmed = await $.confirm(
      i18n.text("user.logout.confirm.title"),
      i18n.text("user.logout.confirm.content"),
    );
    if (!confirmed) {
      return;
    }
    dispatch(logout());
  };

  return (
    <div className={styles.container}>
      <UserManageHeader />

      {!isLoggedIn ? (
        <div className={styles.content}>
          <LoginButtons
            onLoginClick={() => setIsLoginOpen(true)}
            onRegisterClick={() => setIsRegisterOpen(true)}
          />
        </div>
      ) : (
        <div className={styles.content}>
          <Menu
            mode="inline"
            selectedKeys={[activeTab]}
            onClick={(e) => {
              if (e.key === "logout") {
                void handleLogout();
              } else {
                dispatch(setActiveTab(e.key as UserTabType));
              }
            }}
            items={[
              {
                key: "profile",
                icon: <UserOutlined />,
                label: i18n.text("user.menu.profile"),
              },
              {
                key: "groups",
                icon: <TeamOutlined />,
                label: i18n.text("user.menu.groups"),
              },
              {
                key: "groupApplications",
                icon: <FileTextOutlined />,
                label: i18n.text("user.menu.groupApplications"),
              },
              {
                key: "groupInvitations",
                icon: <MailOutlined />,
                label: i18n.text("user.menu.groupInvitations"),
              },
              {
                type: "divider",
              },
              {
                key: "logout",
                icon: <LogoutOutlined />,
                label: i18n.text("user.menu.logout"),
                danger: true,
              },
            ]}
          />
        </div>
      )}

      <LoginForm
        open={isLoginOpen}
        onCancel={() => setIsLoginOpen(false)}
        onSuccess={handleLoginSuccess}
        onRegisterClick={() => {
          setIsLoginOpen(false);
          setIsRegisterOpen(true);
        }}
      />

      <RegisterForm
        open={isRegisterOpen}
        onCancel={() => setIsRegisterOpen(false)}
        onSuccess={handleRegisterSuccess}
        onLoginClick={() => {
          setIsRegisterOpen(false);
          setIsLoginOpen(true);
        }}
      />
    </div>
  );
};

export default UserManage;
