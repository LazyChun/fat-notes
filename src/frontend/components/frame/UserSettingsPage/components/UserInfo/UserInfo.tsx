import React from "react";
import { Descriptions, Avatar, Card } from "antd";
import { UserOutlined } from "@ant-design/icons";
import { useAppSelector } from "reducers/store";
import { useIntl } from "react-intl";
import dayjs from "dayjs";

const UserInfo = () => {
  const { user } = useAppSelector((state) => state.auth);
  const intl = useIntl();

  if (!user) {
    return null;
  }

  return (
    <Card title={intl.formatMessage({ id: "primarySidebar.userManage.title" })}>
      <div style={{ display: "flex", marginBottom: 24, alignItems: "center" }}>
        <Avatar
          size={64}
          src={user.avatar}
          icon={<UserOutlined />}
          style={{ marginRight: 16 }}
        />
        <div>
          <h2 style={{ margin: 0 }}>{user.username}</h2>
          <div style={{ color: "rgba(0, 0, 0, 0.45)" }}>{user.email}</div>
        </div>
      </div>

      <Descriptions column={1} bordered>
        <Descriptions.Item
          label={intl.formatMessage({ id: "user.profile.username" })}
        >
          {user.username}
        </Descriptions.Item>
        <Descriptions.Item
          label={intl.formatMessage({ id: "user.profile.email" })}
        >
          {user.email}
        </Descriptions.Item>
        {user.role && (
          <Descriptions.Item
            label={intl.formatMessage({ id: "user.profile.role" })}
          >
            {user.role}
          </Descriptions.Item>
        )}
        {user.createdAt && (
          <Descriptions.Item
            label={intl.formatMessage({ id: "user.profile.createdAt" })}
          >
            {dayjs(user.createdAt).format("YYYY-MM-DD HH:mm:ss")}
          </Descriptions.Item>
        )}
      </Descriptions>
    </Card>
  );
};

export default UserInfo;
