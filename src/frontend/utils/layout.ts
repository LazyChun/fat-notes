/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:49:05
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:49:05
 */
const LAYOUT_CONF_KEYS = [
  "layoutShowPrimarySidebar",
  "layoutShowSecondarySidebar",
  "layoutShowPanelSidebar",
  "layoutShowActivityBar",
  "layoutShowStatusBar",
  "layoutLeft",
  "layoutPanel",
  "primarySidebarSize",
  "secondarySidebarSize",
  "panelSize",
  "splitPanels",
  "activePanelId",
];

// 获取布局配置keys
const getLayoutConfKeys = () => {
  return LAYOUT_CONF_KEYS;
};

export default { getLayoutConfKeys };
