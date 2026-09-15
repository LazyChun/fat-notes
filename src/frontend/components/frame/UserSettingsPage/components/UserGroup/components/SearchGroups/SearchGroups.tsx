import React, { useEffect, useState } from "react";
import { Table, Input, Button, Tag, message } from "antd";
import { requests } from "utils";
import { useI18n } from "hooks";
import { Group } from "../../types";
import styles from "./SearchGroups.less";
import { ApplyGroupModal } from "./components";

interface PageData<T> {
  items?: T[];
  page?: number;
  page_size?: number;
  total?: number;
  total_pages?: number;
}

interface SearchGroupsProps {
  onJoined?: () => void;
  refreshToken?: number;
}

const SearchGroups: React.FC<SearchGroupsProps> = (props) => {
  const { onJoined, refreshToken } = props;
  const i18n = useI18n();
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState<Group[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [joinSubmittingGroupId, setJoinSubmittingGroupId] = useState<
    string | null
  >(null);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applyGroup, setApplyGroup] = useState<Group | null>(null);
  const [applyMessage, setApplyMessage] = useState("");
  const [applySubmitting, setApplySubmitting] = useState(false);

  const searchGroups = async (targetPage?: number) => {
    const currentPage = targetPage ?? page;
    setLoading(true);
    try {
      const res = await requests.get<PageData<Group>>(
        "/app/server/notJoinedGroups",
        {
          page: currentPage,
          page_size: 10,
          search: searchText,
        },
      );
      if (res.code === 200) {
        setGroups(res.data?.items || []);
        setTotal(res.data?.total || 0);
      } else {
        message.error(
          res.message || i18n.text("user.group.error.searchGroups"),
        );
      }
    } catch (error) {
      message.error(i18n.text("user.group.error.network"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    searchGroups(page);
  }, [page]);

  useEffect(() => {
    if (refreshToken === undefined) return;
    searchGroups(page);
  }, [refreshToken]);

  const handleSearch = () => {
    setPage(1);
    searchGroups(1);
  };

  const handleJoin = async (groupId: string) => {
    setJoinSubmittingGroupId(groupId);
    try {
      const res = await requests.post<unknown>(
        `/app/server/groups/${groupId}/join`,
        {},
      );
      if (res.code === 200) {
        message.success(i18n.text("user.group.join.success"));
        await searchGroups(page);
        onJoined?.();
        return;
      }
      message.error(res.message || i18n.text("user.group.error.join"));
    } catch (error) {
      message.error(i18n.text("user.group.error.network"));
    } finally {
      setJoinSubmittingGroupId(null);
    }
  };

  const openApplyModal = (group: Group) => {
    setApplyGroup(group);
    setApplyMessage("");
    setApplyModalOpen(true);
  };

  const closeApplyModal = () => {
    setApplyModalOpen(false);
    setApplyGroup(null);
    setApplyMessage("");
  };

  const submitApply = async () => {
    if (!applyGroup?.id) return;
    setApplySubmitting(true);
    try {
      const res = await requests.post<unknown>(
        `/app/server/groups/${applyGroup.id}/apply`,
        {
          message: applyMessage.trim(),
        },
      );
      if (res.code === 200) {
        message.success(i18n.text("user.group.apply.success"));
        closeApplyModal();
        await searchGroups(page);
        return;
      }
      message.error(res.message || i18n.text("user.group.error.apply"));
    } catch (error) {
      message.error(i18n.text("user.group.error.network"));
    } finally {
      setApplySubmitting(false);
    }
  };

  const handleAction = (group: Group) => {
    if (group.join_type === "apply") {
      if (group.application_status === "applied") return;
      openApplyModal(group);
      return;
    }
    if (group.join_type === "free") {
      handleJoin(group.id);
      return;
    }
    message.info(i18n.text("user.group.join.inviteOnly"));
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
    },
    {
      title: i18n.text("user.group.column.action"),
      key: "action",
      render: (_: unknown, record: Group) => {
        const isApply = record.join_type === "apply";
        const isInvite = record.join_type === "invite";
        const isApplied =
          isApply && (record.application_status || "") === "applied";
        return (
          <Button
            size="small"
            type="primary"
            disabled={isInvite || isApplied}
            loading={joinSubmittingGroupId === record.id}
            onClick={() => handleAction(record)}
          >
            {isApply
              ? isApplied
                ? i18n.text("user.group.action.applied")
                : i18n.text("user.group.action.apply")
              : i18n.text("user.group.action.join")}
          </Button>
        );
      },
    },
  ];

  return (
    <div className={styles["search-groups-container"]}>
      <div className={styles["search-bar"]}>
        <Input
          placeholder={i18n.text("user.group.searchGroups.search.placeholder")}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={handleSearch}
          style={{ width: 300 }}
        />
        <Button type="primary" onClick={handleSearch} loading={loading}>
          {i18n.text("user.group.button.search")}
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
      <ApplyGroupModal
        open={applyModalOpen}
        submitting={applySubmitting}
        message={applyMessage}
        onMessageChange={setApplyMessage}
        onOk={submitApply}
        onCancel={closeApplyModal}
      />
    </div>
  );
};

export default SearchGroups;
