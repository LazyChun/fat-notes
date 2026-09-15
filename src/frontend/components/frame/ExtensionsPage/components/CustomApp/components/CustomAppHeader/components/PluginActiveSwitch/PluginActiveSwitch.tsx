import React, { useEffect, useState } from "react";
import { Space, Switch, message } from "antd";
import { useAppDispatch } from "reducers/store";
import { loadSinglePlugin, unloadPlugin } from "reducers/app/appSlice";

interface PluginActiveSwitchProps {
  pluginId: string;
}

const PluginActiveSwitch: React.FC<PluginActiveSwitchProps> = ({
  pluginId,
}) => {
  const dispatch = useAppDispatch();
  const [isBuilt, setIsBuilt] = useState(false);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!pluginId) return;
    const fetchStatus = async () => {
      try {
        const resp = await $.get<{ isBuilt: boolean; active: boolean }>(
          `app/extension/getPluginBuildStatus/${pluginId}`,
        );
        if (resp.isOk && resp.data) {
          setIsBuilt(resp.data.isBuilt);
          setIsActive(resp.data.active);
        }
      } catch (e) {
        console.error("Failed to fetch plugin build status", e);
      }
    };

    fetchStatus();

    const handlePluginBuilt = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail?.pluginId === pluginId) {
        fetchStatus();
      }
    };

    window.addEventListener("plugin-built", handlePluginBuilt);
    return () => {
      window.removeEventListener("plugin-built", handlePluginBuilt);
    };
  }, [pluginId]);

  const handleToggleActive = async (checked: boolean) => {
    try {
      const resp = await $.post("app/extension/togglePluginActive", {
        pluginId,
        active: checked,
      });
      if (!resp.isOk) {
        message.error(resp.message || "状态更新失败");
        return;
      }
      setIsActive(checked);
      // Load or unload plugin based on toggle state
      if (checked) {
        dispatch(loadSinglePlugin(pluginId));
      } else {
        dispatch(unloadPlugin(pluginId));
      }
      message.success(`应用已${checked ? "启用" : "禁用"}`);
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

export default PluginActiveSwitch;
