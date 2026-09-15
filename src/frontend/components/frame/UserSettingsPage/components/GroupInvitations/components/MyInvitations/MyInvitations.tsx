import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Select, Space, Table, message } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { requests, time } from "utils";
import StatusTag from "../StatusTag/StatusTag";
import styles from "../../GroupInvitations.less";

type InvitationStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "expired"
  | "cancelled"
  | string;

interface GroupInvitationItem {
  id: string;
  group_id: string;
  group_name: string;
  inviter_id: string | null;
  inviter_name: string | null;
  inviter_email: string | null;
  status: InvitationStatus;
  message: string;
  responded_at: number | null;
  expires_at: number | null;
  created_at: number | null;
  updated_at: number | null;
}

interface PageData<T> {
  list?: T[];
  total?: number;
  page?: number;
  page_size?: number;
}

type StatusFilter =
  | "all"
  | "pending"
  | "accepted"
  | "rejected"
  | "expired"
  | "cancelled";

const MyInvitations = () => {
  const i18n = useI18n();
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<GroupInvitationItem[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<StatusFilter>("pending");

  const statusOptions = useMemo(
    () => [
      { value: "all", label: i18n.text("user.groupInvitations.status.all") },
      {
        value: "pending",
        label: i18n.text("user.groupInvitations.status.pending"),
      },
      {
        value: "accepted",
        label: i18n.text("user.groupInvitations.status.accepted"),
      },
      {
        value: "rejected",
        label: i18n.text("user.groupInvitations.status.rejected"),
      },
      {
        value: "expired",
        label: i18n.text("user.groupInvitations.status.expired"),
      },
      {
        value: "cancelled",
        label: i18n.text("user.groupInvitations.status.cancelled"),
      },
    ],
    [i18n.locale],
  );

  const fetchInvitations = useCallback(
    async (targetPage: number, targetStatus: StatusFilter) => {
      setLoading(true);
      try {
        const params: Record<string, unknown> = {
          page: targetPage,
          page_size: pageSize,
        };
        if (targetStatus !== "all") {
          params.status = targetStatus;
        }

        const res = await requests.get<PageData<GroupInvitationItem>>(
          "/app/server/myGroupInvitations",
          params,
        );
        if (res.code === 200) {
          setItems(res.data?.list || []);
          setTotal(res.data?.total || 0);
        } else {
          message.error(
            res.message || i18n.text("user.groupInvitations.error.fetch"),
          );
        }
      } catch {
        message.error(i18n.text("user.groupInvitations.error.network"));
      } finally {
        setLoading(false);
      }
    },
    [i18n.locale, pageSize],
  );

  useEffect(() => {
    fetchInvitations(page, status);
  }, [fetchInvitations, page, status]);

  const columns = useMemo(
    () => [
      {
        title: i18n.text("user.groupInvitations.column.groupName"),
        dataIndex: "group_name",
        key: "group_name",
        minWidth: 200,
        ellipsis: true,
        render: (val: string) => val || "--",
      },
      {
        title: i18n.text("user.groupInvitations.column.inviter"),
        dataIndex: "inviter_name",
        key: "inviter",
        minWidth: 200,
        ellipsis: true,
        render: (_: unknown, record: GroupInvitationItem) => {
          const name = record.inviter_name || "--";
          if (!record.inviter_email) return name;
          return `${name} (${record.inviter_email})`;
        },
      },
      {
        title: i18n.text("user.groupInvitations.column.status"),
        dataIndex: "status",
        key: "status",
        render: (val: InvitationStatus) => <StatusTag status={val} />,
      },
      {
        title: i18n.text("user.groupInvitations.column.message"),
        dataIndex: "message",
        key: "message",
        ellipsis: true,
        render: (val: string) => val || "--",
      },
      {
        title: i18n.text("user.groupInvitations.column.expiresAt"),
        dataIndex: "expires_at",
        key: "expires_at",
        width: 150,
        render: (val: number | null) => (val ? time.format(val) : "--"),
      },
      {
        title: i18n.text("user.groupInvitations.column.createdAt"),
        dataIndex: "created_at",
        key: "created_at",
        width: 150,
        render: (val: number | null) => (val ? time.format(val) : "--"),
      },
    ],
    [i18n.locale],
  );

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <Space>
          <span className={styles.label}>
            {i18n.text("user.groupInvitations.filter.status")}
          </span>
          <Select
            value={status}
            options={statusOptions}
            style={{ width: 160 }}
            onChange={(next) => {
              setPage(1);
              setStatus(next as StatusFilter);
            }}
          />
        </Space>

        <Button
          icon={<ReloadOutlined />}
          onClick={() => fetchInvitations(page, status)}
          loading={loading}
        >
          {i18n.text("common.refresh")}
        </Button>
      </div>

      <Table<GroupInvitationItem>
        loading={loading}
        rowKey="id"
        size={"small"}
        dataSource={items}
        columns={columns}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: false,
          onChange: (nextPage) => setPage(nextPage),
        }}
      />
    </div>
  );
};

export default MyInvitations;
