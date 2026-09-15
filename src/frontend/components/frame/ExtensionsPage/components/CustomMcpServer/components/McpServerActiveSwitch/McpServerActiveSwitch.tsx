import React, { useEffect, useState } from "react";
import { Space, Switch, message } from "antd";

interface McpServerActiveSwitchProps {
  serverId: string;
}

const McpServerActiveSwitch: React.FC<McpServerActiveSwitchProps> = ({
  serverId,
}) => {
  const [isBuilt, setIsBuilt] = useState(false);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!serverId) return;
    const fetchStatus = async () => {
      try {
        const resp = await $.get<{ isBuilt: boolean; active: boolean }>(
          `app/extension/getMcpServerBuildStatus/${serverId}`,
        );
        if (resp.isOk && resp.data) {
          setIsBuilt(resp.data.isBuilt);
          setIsActive(resp.data.active);
        }
      } catch (e) {
        console.error("Failed to fetch MCP Server build status", e);
      }
    };

    fetchStatus();

    const handleBuilt = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail?.serverId === serverId) {
        fetchStatus();
      }
    };

    window.addEventListener("mcp-server-built", handleBuilt);
    return () => {
      window.removeEventListener("mcp-server-built", handleBuilt);
    };
  }, [serverId]);

  const handleToggleActive = async (checked: boolean) => {
    try {
      const resp = await $.post("app/extension/toggleMcpServerActive", {
        serverId,
        active: checked,
      });
      if (!resp.isOk) {
        message.error(resp.message || "状态更新失败");
        return;
      }
      setIsActive(checked);
      message.success(`MCP Server已${checked ? "启用" : "禁用"}`);
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "状态更新失败";
      message.error(errorMessage);
    }
  };

  if (!isBuilt) return null;

  return (
    <div className="flex items-center mr-2">
      <Space size={4}>
        <span className="text-xs mr-1 text-gray-500">
          {isActive ? "已启用" : "已禁用"}
        </span>
        <Switch size="small" checked={isActive} onChange={handleToggleActive} />
      </Space>
    </div>
  );
};

export default McpServerActiveSwitch;
