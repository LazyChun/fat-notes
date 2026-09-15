import React, { useState } from "react";
import { Tabs } from "antd";
import { useI18n } from "hooks";
import { ApplicationsToMe, MyApplications } from "./components";

const GroupApplications = () => {
  const i18n = useI18n();
  const [activeTab, setActiveTab] = useState("applicationsToMe");

  return (
    <Tabs
      activeKey={activeTab}
      onChange={setActiveTab}
      items={[
        {
          key: "applicationsToMe",
          label: i18n.text("user.groupApplications.tab.managed"),
          children: <ApplicationsToMe />,
        },
        {
          key: "myApplications",
          label: i18n.text("user.groupApplications.tab.my"),
          children: <MyApplications />,
        },
      ]}
    />
  );
};

export default GroupApplications;
