import React from "react";
import {
  Button,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  message,
} from "antd";
import { useI18n } from "hooks";
import { requests } from "utils";
import { Group, GroupMember } from "../../../../types";
import styles from "./MembersModal.less";

interface MembersModalProps {
  open: boolean;
  group: Group | null;
  loading: boolean;
  members: GroupMember[];
  page: number;
  total: number;
  searchText: string;
  onSearchTextChange: (next: string) => void;
  onSearch: () => void;
  onPageChange: (nextPage: number) => void;
  onRefresh: () => void;
  onGroupsRefresh?: () => void;
  onCancel: () => void;
}

const isRecord = (val: unknown): val is Record<string, unknown> => {
  return typeof val === "object" && val !== null && !Array.isArray(val);
};

const getMemberField = (m: GroupMember, key: string): unknown => {
  const direct = m[key];
  if (direct !== undefined && direct !== null) return direct;
  const user = isRecord(m.user) ? m.user : null;
  if (!user) return undefined;
  const nested = user[key];
  return nested;
};

const getUserId = (m: GroupMember): string | null => {
  const id = getMemberField(m, "user_id") || getMemberField(m, "id");
  if (typeof id === "string" && id) return id;
  if (typeof id === "number" && Number.isFinite(id)) return String(id);
  return null;
};

const MembersModal: React.FC<MembersModalProps> = (props) => {
  const {
    open,
    group,
    loading,
    members,
    page,
    total,
    searchText,
    onSearchTextChange,
    onSearch,
    onPageChange,
    onRefresh,
    onGroupsRefresh,
    onCancel,
  } = props;
  const i18n = useI18n();
  const [removingUserId, setRemovingUserId] = React.useState<string | null>(
    null,
  );

  const isCurrentUserAdmin = group?.current_user_role === "admin";

  const removeMember = async (groupId: string, userId: string) => {
    setRemovingUserId(userId);
    try {
      const res = await requests.delete<unknown>(
        `/app/server/groups/${groupId}/members/${userId}`,
      );
      if (res.code === 200) {
        message.success(i18n.text("user.group.members.remove.success"));
        onRefresh();
        onGroupsRefresh?.();
        return;
      }
      message.error(
        res.message || i18n.text("user.group.members.remove.error"),
      );
    } catch (error) {
      message.error(i18n.text("user.group.error.network"));
    } finally {
      setRemovingUserId(null);
    }
  };

  const columns = [
    {
      title: i18n.text("user.profile.username"),
      key: "username",
      render: (_: unknown, record: GroupMember) =>
        String(
          getMemberField(record, "username") ||
            getMemberField(record, "name") ||
            "",
        ),
    },
    {
      title: i18n.text("user.profile.role"),
      key: "role",
      render: (_: unknown, record: GroupMember) => {
        const role = String(getMemberField(record, "role") || "");
        if (role === "admin") {
          return <Tag color="gold">{i18n.text("user.group.role.admin")}</Tag>;
        }
        if (role === "member") {
          return <Tag>{i18n.text("user.group.role.member")}</Tag>;
        }
        return role || "-";
      },
    },
  ] as const;

  return (
    <Modal
      className={styles["members-modal"]}
      open={open}
      width={860}
      title={
        group?.name
          ? `${group.name} - ${i18n.text("user.group.members.title")}`
          : i18n.text("user.group.members.title")
      }
      onCancel={onCancel}
      footer={null}
      destroyOnClose
    >
      <div
        className={styles["search-bar"]}
        style={{ marginBottom: 8, marginTop: 16 }}
      >
        <Space.Compact>
          <Input
            placeholder={i18n.text("user.group.members.search.placeholder")}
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
        dataSource={members}
        rowKey={(record, index) =>
          String(
            getMemberField(record, "id") ||
              getMemberField(record, "user_id") ||
              index,
          )
        }
        pagination={{
          current: page,
          pageSize: 10,
          total,
          onChange: onPageChange,
        }}
        columns={[
          ...columns,
          ...(isCurrentUserAdmin
            ? [
                {
                  title: i18n.text("user.group.column.action"),
                  key: "action",
                  width: 140,
                  render: (_: unknown, record: GroupMember) => {
                    const role = String(getMemberField(record, "role") || "");
                    if (role === "admin") return "-";
                    const groupId = group?.id || "";
                    const userId = getUserId(record);
                    if (!groupId || !userId) return "-";
                    const removing = removingUserId === userId;
                    return (
                      <Popconfirm
                        title={i18n.text(
                          "user.group.members.remove.confirm.title",
                        )}
                        description={i18n.text(
                          "user.group.members.remove.confirm.content",
                        )}
                        okText={i18n.text("common.ok")}
                        cancelText={i18n.text("common.cancel")}
                        okButtonProps={{ danger: true, loading: removing }}
                        onConfirm={() => removeMember(groupId, userId)}
                      >
                        <Button danger size="small" loading={removing}>
                          {i18n.text("user.group.members.remove")}
                        </Button>
                      </Popconfirm>
                    );
                  },
                },
              ]
            : []),
        ]}
      />
    </Modal>
  );
};

export default MembersModal;
