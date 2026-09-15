import React, { useMemo } from "react";
import { Tag } from "antd";
import { useI18n } from "hooks";
import "./StatusTag.less";

interface StatusTagProps {
  status: string | null | undefined;
}

const StatusTag: React.FC<StatusTagProps> = (props) => {
  const { status } = props;
  const i18n = useI18n();

  const { color, text } = useMemo(() => {
    const s = (status || "").toLowerCase();
    if (s === "pending") {
      return {
        color: "gold",
        text: i18n.text("user.groupInvitations.status.pending"),
      };
    }
    if (s === "accepted" || s === "approved") {
      return {
        color: "green",
        text: i18n.text("user.groupInvitations.status.accepted"),
      };
    }
    if (s === "rejected") {
      return {
        color: "red",
        text: i18n.text("user.groupInvitations.status.rejected"),
      };
    }
    if (s === "expired") {
      return {
        color: "default",
        text: i18n.text("user.groupInvitations.status.expired"),
      };
    }
    if (s === "cancelled") {
      return {
        color: "default",
        text: i18n.text("user.groupInvitations.status.cancelled"),
      };
    }
    if (s) return { color: "default", text: s };
    return { color: "default", text: "--" };
  }, [i18n.locale, status]);

  return <Tag color={color}>{text}</Tag>;
};

export default StatusTag;
