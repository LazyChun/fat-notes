/*
 * @Author: lazychun
 * @Date: 2026-09-14 16:06:40
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 18:23:44
 */
namespace AppState {
  export interface PluginConfig {
    /** Plugin unique ID */
    id: string;
    /** Plugin display name */
    name: string;
    /** Plugin description */
    description?: string;
    /** Plugin icon name or URL */
    icon?: string;
    /** Plugin version */
    version?: string;
    /** Whether the plugin is active */
    active: boolean;
    /** Extracted menus from menuBar blocks */
    menus: FrameState.Menu[];
    /** Blocks inside mainPanel box */
    mainPanelBlocks: Blocksboard.BlockItem[];
    /** Blocks inside primarySidebar box */
    primarySidebarBlocks: Blocksboard.BlockItem[];
    /** Blocks inside statusBar box */
    statusBarBlocks: Blocksboard.BlockItem[];
    /** Blocks inside secondaryPanel box */
    secondaryPanelBlocks: Blocksboard.BlockItem[];
    /** All blocks from the dashboard */
    allBlocks: Blocksboard.BlockItem[];
  }

  export interface Value {
    /** Whether plugin data is being loaded */
    loading: boolean;
    /** List of active plugin configs */
    activeApps: PluginConfig[];
  }
}
