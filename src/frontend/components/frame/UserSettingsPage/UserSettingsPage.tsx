import React from "react";
import { useAppSelector } from "reducers/store";
import {
  NotLogin,
  UserInfo,
  UserGroup,
  GroupApplications,
  GroupInvitations,
} from "./components";

interface UserSettingsProps {}

const UserSettingsPage = (props: UserSettingsProps) => {
  const { isLoggedIn } = useAppSelector((state) => state.auth);
  const { activeTab } = useAppSelector((state) => state.user);

  if (!isLoggedIn) {
    return <NotLogin />;
  }

  return (
    <div style={{ padding: 20 }}>
      {activeTab === "profile" && <UserInfo />}
      {activeTab === "groups" && <UserGroup />}
      {activeTab === "groupApplications" && <GroupApplications />}
      {activeTab === "groupInvitations" && <GroupInvitations />}
    </div>
  );
};

export default UserSettingsPage;
