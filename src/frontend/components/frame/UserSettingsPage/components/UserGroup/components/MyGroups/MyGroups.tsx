import React, { useEffect, useState } from "react";
import {
  Table,
  Input,
  Button,
  Tag,
  message,
  Modal,
  Form,
  Select,
  Space,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { requests } from "utils";
import { useI18n } from "hooks";
import { Group, GroupMember } from "../../types";
import { EditGroupModal, InviteMembersModal, MembersModal } from "./components";
import styles from "./MyGroups.less";

interface PageData<T> {
  items?: T[];
  page?: number;
  page_size?: number;
  total?: number;
  total_pages?: number;
}

interface MyGroupsProps {
  refreshToken?: number;
  onLeft?: () => void;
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

const MyGroups: React.FC<MyGroupsProps> = (props) => {
  const { refreshToken, onLeft } = props;
  const i18n = useI18n();
  const [createForm] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState<Group[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchText, setSearchText] = useState("");

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);

  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [membersGroup, setMembersGroup] = useState<Group | null>(null);
  const [membersLoading, setMembersLoading] = useState(false);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [membersPage, setMembersPage] = useState(1);
  const [membersTotal, setMembersTotal] = useState(0);
  const [membersSearchText, setMembersSearchText] = useState("");
  const [membersSearchApplied, setMembersSearchApplied] = useState("");

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteGroup, setInviteGroup] = useState<Group | null>(null);
  const [notMembersLoading, setNotMembersLoading] = useState(false);
  const [notMembers, setNotMembers] = useState<GroupMember[]>([]);
  const [notMembersPage, setNotMembersPage] = useState(1);
  const [notMembersTotal, setNotMembersTotal] = useState(0);
  const [notMembersSearchText, setNotMembersSearchText] = useState("");
  const [notMembersSearchApplied, setNotMembersSearchApplied] = useState("");
  const [selectedInviteeIds, setSelectedInviteeIds] = useState<string[]>([]);
  const [sendInviteMessage, setSendInviteMessage] = useState(false);
  const [inviteMessage, setInviteMessage] = useState("");
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [leaveSubmittingGroupId, setLeaveSubmittingGroupId] = useState<
    string | null
  >(null);

  const fetchMyGroups = async (targetPage?: number) => {
    const currentPage = targetPage ?? page;
    setLoading(true);
    try {
      const res = await requests.get<PageData<Group>>("/app/server/myGroups", {
        page: currentPage,
        page_size: 10,
        search: searchText,
      });
      if (res.code === 200) {
        setGroups(res.data?.items || []);
        setTotal(res.data?.total || 0);
      } else {
        message.error(
          res.message || i18n.text("user.group.error.fetchMyGroups"),
        );
      }
    } catch (error) {
      message.error(i18n.text("user.group.error.network"));
    } finally {
      setLoading(false);
    }
  };

  const fetchGroupMembers = async () => {
    if (!membersGroup?.id) return;
    setMembersLoading(true);
    try {
      const res = await requests.get<PageData<GroupMember>>(
        `/app/server/groups/${membersGroup.id}/members`,
        {
          page: membersPage,
          page_size: 10,
          search: membersSearchApplied,
        },
      );
      if (res.code === 200) {
        setMembers(res.data?.items || []);
        setMembersTotal(res.data?.total || 0);
      } else {
        message.error(
          res.message || i18n.text("user.group.error.fetchMembers"),
        );
      }
    } catch (error) {
      message.error(i18n.text("user.group.error.network"));
    } finally {
      setMembersLoading(false);
    }
  };

  const fetchGroupNotMembers = async () => {
    if (!inviteGroup?.id) return;
    setNotMembersLoading(true);
    try {
      const res = await requests.get<PageData<GroupMember>>(
        `/app/server/groups/${inviteGroup.id}/not-members`,
        {
          page: notMembersPage,
          page_size: 10,
          search: notMembersSearchApplied,
        },
      );
      if (res.code === 200) {
        setNotMembers(res.data?.items || []);
        setNotMembersTotal(res.data?.total || 0);
      } else {
        message.error(
          res.message || i18n.text("user.group.error.fetchNotMembers"),
        );
      }
    } catch (error) {
      message.error(i18n.text("user.group.error.network"));
    } finally {
      setNotMembersLoading(false);
    }
  };

  useEffect(() => {
    fetchMyGroups(page);
  }, [page]);

  useEffect(() => {
    if (refreshToken === undefined) return;
    fetchMyGroups(page);
  }, [refreshToken]);

  useEffect(() => {
    if (!membersModalOpen || !membersGroup?.id) return;
    fetchGroupMembers();
  }, [membersModalOpen, membersGroup?.id, membersPage, membersSearchApplied]);

  useEffect(() => {
    if (!inviteModalOpen || !inviteGroup?.id) return;
    fetchGroupNotMembers();
  }, [
    inviteModalOpen,
    inviteGroup?.id,
    notMembersPage,
    notMembersSearchApplied,
  ]);

  const handleSearch = () => {
    setPage(1);
    fetchMyGroups(1);
  };

  const openCreateModal = () => {
    setCreateModalOpen(true);
    createForm.setFieldsValue({
      name: "",
      description: "",
      join_type: "apply",
    });
  };

  const closeCreateModal = () => {
    setCreateModalOpen(false);
    createForm.resetFields();
  };

  const handleCreateGroup = async () => {
    const values = await createForm.validateFields();
    setCreateSubmitting(true);
    try {
      const res = await requests.post<Group>("/app/server/groups", {
        name: values.name as string,
        description: (values.description as string) || "",
        join_type: values.join_type as "apply" | "free",
      });
      if (res.code === 200) {
        message.success(i18n.text("user.group.create.success"));
        closeCreateModal();
        setPage(1);
        fetchMyGroups(1);
        return;
      }
      message.error(res.message || i18n.text("user.group.create.error"));
    } catch (error) {
      message.error(i18n.text("user.group.error.network"));
    } finally {
      setCreateSubmitting(false);
    }
  };

  const openEditModal = (group: Group) => {
    setEditingGroup(group);
    setEditModalOpen(true);
  };

  const closeEditModal = () => {
    setEditModalOpen(false);
    setEditingGroup(null);
  };

  const openMembersModal = (group: Group) => {
    setMembersGroup(group);
    setMembersModalOpen(true);
    setMembersPage(1);
    setMembersSearchText("");
    setMembersSearchApplied("");
  };

  const handleMembersSearch = () => {
    setMembersPage(1);
    setMembersSearchApplied(membersSearchText);
  };

  const openInviteModal = (group: Group) => {
    setInviteGroup(group);
    setInviteModalOpen(true);
    setNotMembersPage(1);
    setNotMembersSearchText("");
    setNotMembersSearchApplied("");
    setSelectedInviteeIds([]);
    setSendInviteMessage(false);
    setInviteMessage("");
  };

  const closeInviteModal = () => {
    setInviteModalOpen(false);
    setInviteGroup(null);
    setSendInviteMessage(false);
    setInviteMessage("");
  };

  const handleNotMembersSearch = () => {
    setNotMembersPage(1);
    setNotMembersSearchApplied(notMembersSearchText);
  };

  const handleBatchInvite = async () => {
    if (!inviteGroup?.id) return;
    if (selectedInviteeIds.length === 0) {
      message.warning(i18n.text("user.group.invite.select.required"));
      return;
    }
    setInviteSubmitting(true);
    try {
      const res = await requests.post(
        `/app/server/groups/${inviteGroup.id}/batch-invite`,
        {
          invitee_ids: selectedInviteeIds,
          message: sendInviteMessage ? inviteMessage : "",
        },
      );
      if (res.code === 200) {
        message.success(i18n.text("user.group.invite.success"));
        closeInviteModal();
        return;
      }
      message.error(res.message || i18n.text("user.group.invite.error"));
    } catch (error) {
      message.error(i18n.text("user.group.error.network"));
    } finally {
      setInviteSubmitting(false);
    }
  };

  const leaveGroup = async (groupId: string) => {
    setLeaveSubmittingGroupId(groupId);
    try {
      const res = await requests.post<unknown>(
        `/app/server/groups/${groupId}/leave`,
        {},
      );
      if (res.code === 200) {
        message.success(i18n.text("user.group.leave.success"));
        setPage(1);
        fetchMyGroups(1);
        onLeft?.();
        return;
      }
      message.error(res.message || i18n.text("user.group.error.leave"));
    } catch (error) {
      message.error(i18n.text("user.group.error.network"));
    } finally {
      setLeaveSubmittingGroupId(null);
    }
  };

  const confirmLeave = (group: Group) => {
    Modal.confirm({
      title: i18n.text("user.group.leave.confirm.title"),
      content: i18n.text("user.group.leave.confirm.content"),
      okText: i18n.text("common.ok"),
      cancelText: i18n.text("common.cancel"),
      okButtonProps: { danger: true },
      onOk: async () => {
        await leaveGroup(group.id);
      },
    });
  };

  const columns = [
    {
      title: i18n.text("user.group.column.name"),
      dataIndex: "name",
      key: "name",
    },
    {
      title: i18n.text("user.group.column.description"),
      dataIndex: "description",
      key: "description",
      render: (text: string) =>
        text || i18n.text("user.group.description.empty"),
    },
    {
      title: i18n.text("user.group.column.joinType"),
      dataIndex: "join_type",
      key: "join_type",
      render: (type: string) => (
        <Tag color={type === "free" ? "green" : "blue"}>
          {type === "free"
            ? i18n.text("user.group.joinType.free")
            : type === "invite"
              ? i18n.text("user.group.joinType.invite")
              : i18n.text("user.group.joinType.apply")}
        </Tag>
      ),
    },
    {
      title: i18n.text("user.group.column.memberCount"),
      dataIndex: "member_count",
      key: "member_count",
      render: (count: number | null | undefined, record: Group) => (
        <Button
          size="small"
          type="link"
          onClick={() => openMembersModal(record)}
        >
          {count ?? 0}
        </Button>
      ),
    },
    {
      title: i18n.text("user.group.column.myRole"),
      dataIndex: "current_user_role",
      key: "current_user_role",
      render: (role: string | undefined) => {
        if (role === "admin") {
          return <Tag color="gold">{i18n.text("user.group.role.admin")}</Tag>;
        }
        if (role === "member") {
          return <Tag>{i18n.text("user.group.role.member")}</Tag>;
        }
        return role ? <Tag>{role}</Tag> : "-";
      },
    },
    {
      title: i18n.text("user.group.column.action"),
      key: "action",
      render: (_: unknown, record: Group) => {
        const role = record.current_user_role;
        if (role === "admin") {
          return (
            <Space size={6}>
              <Button
                size="small"
                type="link"
                onClick={() => openEditModal(record)}
              >
                {i18n.text("user.group.action.edit")}
              </Button>
              <Button
                size="small"
                type="link"
                onClick={() => openInviteModal(record)}
              >
                {i18n.text("user.group.action.invite")}
              </Button>
            </Space>
          );
        }
        if (role === "member") {
          return (
            <Button
              size="small"
              type="link"
              danger
              loading={leaveSubmittingGroupId === record.id}
              onClick={() => confirmLeave(record)}
            >
              {i18n.text("user.group.action.leave")}
            </Button>
          );
        }
        return "-";
      },
    },
  ];

  return (
    <div className={styles["my-groups-container"]}>
      <div className={styles["search-bar"]}>
        <Space.Compact>
          <Input
            placeholder={i18n.text("user.group.myGroups.search.placeholder")}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onPressEnter={handleSearch}
            style={{ width: 300 }}
          />
          <Button type="primary" onClick={handleSearch} loading={loading}>
            {i18n.text("user.group.button.search")}
          </Button>
        </Space.Compact>
        <Button icon={<PlusOutlined />} onClick={openCreateModal}>
          {i18n.text("user.group.button.create")}
        </Button>
      </div>
      <Table
        size="small"
        loading={loading}
        dataSource={groups}
        columns={columns}
        rowKey="id"
        pagination={{
          current: page,
          pageSize: 10,
          total,
          onChange: (p) => setPage(p),
        }}
      />
      <Modal
        open={createModalOpen}
        title={i18n.text("user.group.create.title")}
        okText={i18n.text("common.ok")}
        cancelText={i18n.text("common.cancel")}
        onCancel={closeCreateModal}
        onOk={handleCreateGroup}
        confirmLoading={createSubmitting}
        destroyOnClose
        maskClosable={false}
      >
        <Form form={createForm} style={{ marginTop: 12 }} layout="vertical">
          <Form.Item
            name="name"
            label={i18n.text("user.group.create.form.name")}
            rules={[
              {
                required: true,
                message: i18n.text("user.group.create.form.name.required"),
              },
            ]}
          >
            <Input
              placeholder={i18n.text("user.group.create.form.name.placeholder")}
            />
          </Form.Item>

          <Form.Item
            name="description"
            label={i18n.text("user.group.create.form.description")}
          >
            <Input.TextArea
              placeholder={i18n.text(
                "user.group.create.form.description.placeholder",
              )}
              rows={4}
            />
          </Form.Item>

          <Form.Item
            name="join_type"
            label={i18n.text("user.group.create.form.joinType")}
            rules={[
              {
                required: true,
                message: i18n.text("user.group.create.form.joinType.required"),
              },
            ]}
          >
            <Select
              options={[
                {
                  value: "apply",
                  label: i18n.text("user.group.joinType.apply"),
                },
                {
                  value: "free",
                  label: i18n.text("user.group.joinType.free"),
                },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
      <EditGroupModal
        open={editModalOpen}
        group={editingGroup}
        onCancel={closeEditModal}
        onUpdated={() => fetchMyGroups(page)}
      />
      <MembersModal
        open={membersModalOpen}
        group={membersGroup}
        loading={membersLoading}
        members={members}
        page={membersPage}
        total={membersTotal}
        searchText={membersSearchText}
        onSearchTextChange={setMembersSearchText}
        onSearch={handleMembersSearch}
        onPageChange={setMembersPage}
        onRefresh={fetchGroupMembers}
        onGroupsRefresh={() => fetchMyGroups(page)}
        onCancel={() => setMembersModalOpen(false)}
      />
      <InviteMembersModal
        open={inviteModalOpen}
        group={inviteGroup}
        loading={notMembersLoading}
        submitting={inviteSubmitting}
        users={notMembers}
        page={notMembersPage}
        total={notMembersTotal}
        searchText={notMembersSearchText}
        selectedUserIds={selectedInviteeIds}
        sendMessage={sendInviteMessage}
        message={inviteMessage}
        onSearchTextChange={setNotMembersSearchText}
        onSearch={handleNotMembersSearch}
        onPageChange={setNotMembersPage}
        onSelectedUserIdsChange={setSelectedInviteeIds}
        onSendMessageChange={(next) => {
          setSendInviteMessage(next);
          if (!next) setInviteMessage("");
        }}
        onMessageChange={setInviteMessage}
        onCancel={closeInviteModal}
        onInvite={handleBatchInvite}
      />
    </div>
  );
};

export default MyGroups;
