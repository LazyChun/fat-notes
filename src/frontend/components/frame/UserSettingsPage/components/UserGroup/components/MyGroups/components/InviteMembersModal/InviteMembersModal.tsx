import React from "react";
import { Button, Checkbox, Input, Modal, Space, Table, Tag } from "antd";
import { useI18n } from "hooks";
import { Group, GroupMember } from "../../../../types";
import styles from "./InviteMembersModal.less";

interface InviteMembersModalProps {
  open: boolean;
  group: Group | null;
  loading: boolean;
  submitting: boolean;
  users: GroupMember[];
  page: number;
  total: number;
  searchText: string;
  selectedUserIds: string[];
  sendMessage: boolean;
  message: string;
  onSearchTextChange: (next: string) => void;
  onSearch: () => void;
  onPageChange: (nextPage: number) => void;
  onSelectedUserIdsChange: (nextIds: string[]) => void;
  onSendMessageChange: (next: boolean) => void;
  onMessageChange: (next: string) => void;
  onCancel: () => void;
  onInvite: () => void;
}

const isRecord = (val: unknown): val is Record<string, unknown> => {
  return typeof val === "object" && val !== null && !Array.isArray(val);
};

const getUserField = (u: GroupMember, key: string): unknown => {
  const direct = u[key];
  if (direct !== undefined && direct !== null) return direct;
  const user = isRecord(u.user) ? u.user : null;
  if (!user) return undefined;
  return user[key];
};

const getUserId = (u: GroupMember): string | null => {
  const id = getUserField(u, "user_id") || getUserField(u, "id");
  if (typeof id === "string" && id) return id;
  if (typeof id === "number" && Number.isFinite(id)) return String(id);
  return null;
};

const getInviteStatus = (u: GroupMember): string => {
  const s = getUserField(u, "invite_status");
  if (typeof s === "string") return s;
  return "invitable";
};

const isInvited = (u: GroupMember): boolean => {
  return getInviteStatus(u) === "invited";
};

const InviteMembersModal: React.FC<InviteMembersModalProps> = (props) => {
  const {
    open,
    group,
    loading,
    submitting,
    users,
    page,
    total,
    searchText,
    selectedUserIds,
    sendMessage,
    message,
    onSearchTextChange,
    onSearch,
    onPageChange,
    onSelectedUserIdsChange,
    onSendMessageChange,
    onMessageChange,
    onCancel,
    onInvite,
  } = props;
  const i18n = useI18n();

  const footer = (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
      }}
    >
      <Checkbox
        checked={sendMessage}
        onChange={(e) => onSendMessageChange(Boolean(e.target.checked))}
      >
        {i18n.text("user.group.invite.sendMessage")}
      </Checkbox>
      <Space>
        <Button onClick={onCancel}>{i18n.text("common.cancel")}</Button>
        <Button type="primary" loading={submitting} onClick={onInvite}>
          {i18n.text("user.group.invite.ok")}
        </Button>
      </Space>
    </div>
  );

  return (
    <Modal
      className={styles["invite-members-modal"]}
      open={open}
      width={460}
      title={
        group?.name
          ? `${group.name} - ${i18n.text("user.group.invite.title")}`
          : i18n.text("user.group.invite.title")
      }
      onCancel={onCancel}
      footer={footer}
      destroyOnClose
      maskClosable={false}
    >
      <div className={styles["search-bar"]}>
        <Space.Compact>
          <Input
            placeholder={i18n.text("user.group.invite.search.placeholder")}
            value={searchText}
            onChange={(e) => onSearchTextChange(e.target.value)}
            onPressEnter={onSearch}
            style={{ width: 300 }}
          />
          <Button type="primary" onClick={onSearch} loading={loading}>
            {i18n.text("user.group.button.search")}
          </Button>
        </Space.Compact>
      </div>

      <Table
        size="small"
        loading={loading}
        dataSource={users}
        rowKey={(record, index) => getUserId(record) || `idx-${index}`}
        rowSelection={{
          selectedRowKeys: selectedUserIds,
          onChange: (keys) =>
            onSelectedUserIdsChange(
              keys.map(String).filter((k) => !k.startsWith("idx-")),
            ),
          getCheckboxProps: (record) => ({
            disabled: !getUserId(record) || isInvited(record),
          }),
        }}
        pagination={{
          current: page,
          pageSize: 10,
          total,
          onChange: onPageChange,
        }}
        columns={[
          {
            title: i18n.text("user.profile.username"),
            key: "username",
            render: (_: unknown, record: GroupMember) =>
              String(
                getUserField(record, "username") ||
                  getUserField(record, "name") ||
                  "",
              ),
          },
          {
            title: i18n.text("user.profile.email"),
            key: "email",
            render: (_: unknown, record: GroupMember) =>
              String(getUserField(record, "email") || ""),
          },
          {
            title: i18n.text("user.group.invite.status"),
            key: "invite_status",
            render: (_: unknown, record: GroupMember) => {
              const status = getInviteStatus(record);
              if (status === "invited") {
                return (
                  <Tag>{i18n.text("user.group.invite.status.invited")}</Tag>
                );
              }
              if (status === "invitable") {
                return (
                  <Tag color="green">
                    {i18n.text("user.group.invite.status.invitable")}
                  </Tag>
                );
              }
              return <Tag>{status}</Tag>;
            },
          },
        ]}
      />

      {sendMessage ? (
        <Input.TextArea
          className={styles["message-input"]}
          rows={2}
          placeholder={i18n.text("user.group.invite.message.placeholder")}
          value={message}
          onChange={(e) => onMessageChange(e.target.value)}
        />
      ) : null}
    </Modal>
  );
};

export default InviteMembersModal;
