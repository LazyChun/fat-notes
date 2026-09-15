import React, { useState } from "react";
import { Tabs } from "antd";
import { useI18n } from "hooks";
import { InvitationsToMe, MyInvitations } from "./components";

const GroupInvitations = () => {
  const i18n = useI18n();
  const [activeTab, setActiveTab] = useState("invitationsToMe");

  return (
    <Tabs
      activeKey={activeTab}
      onChange={setActiveTab}
      items={[
        {
          key: "invitationsToMe",
          label: i18n.text("user.groupInvitations.tab.received"),
          children: <InvitationsToMe />,
        },
        {
          key: "myInvitations",
          label: i18n.text("user.groupInvitations.tab.sent"),
          children: <MyInvitations />,
        },
      ]}
    />
  );
};

export default GroupInvitations;
