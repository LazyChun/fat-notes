import React, { useState } from "react";
import { Tabs } from "antd";
import { useI18n } from "hooks";
import { MyGroups, SearchGroups } from "./components";
import "./UserGroup.less";

const UserGroup = () => {
  const i18n = useI18n();
  const [activeTab, setActiveTab] = useState("myGroups");
  const [myGroupsRefreshToken, setMyGroupsRefreshToken] = useState(0);
  const [searchGroupsRefreshToken, setSearchGroupsRefreshToken] = useState(0);

  return (
    <div className="user-group-container">
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: "myGroups",
            label: i18n.text("user.group.tab.myGroups"),
            children: (
              <MyGroups
                refreshToken={myGroupsRefreshToken}
                onLeft={() => setSearchGroupsRefreshToken((v) => v + 1)}
              />
            ),
          },
          {
            key: "searchGroups",
            label: i18n.text("user.group.tab.searchGroups"),
            children: (
              <SearchGroups
                refreshToken={searchGroupsRefreshToken}
                onJoined={() => setMyGroupsRefreshToken((v) => v + 1)}
              />
            ),
          },
        ]}
      />
    </div>
  );
};

export default UserGroup;
