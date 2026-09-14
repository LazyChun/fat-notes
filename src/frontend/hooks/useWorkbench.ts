/*
 * @Author: lazychun
 * @Date: 2026-09-15 01:18:36
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 01:18:36
 */
import { useEffect, useState } from "react";
import { useAppSelector } from "reducers/store";
import {
  shouldHidePanel,
  shouldHideSecondarySidebar,
  subscribe,
} from "@/pluginSdk/registry";

const useWorkbench = () => {
  const frameState = useAppSelector((state) => state.frame);
  const {
    chatZoomedIn,
    panelMaximized,
    layoutShowPanelSidebar,
    layoutShowSecondarySidebar,
  } = frameState;

  // Subscribe to plugin contribution registry so the hook re-evaluates when
  // a plugin registers/disposes a hide-secondary-sidebar / hide-panel request.
  const [, setRegistryVersion] = useState(0);
  useEffect(() => {
    const d = subscribe(() => setRegistryVersion((v) => v + 1));
    return () => d.dispose();
  }, []);

  const pluginHidesSecondarySidebar = shouldHideSecondarySidebar();
  const pluginHidesPanel = shouldHidePanel();

  return {
    layoutShowPanelSidebar:
      chatZoomedIn || pluginHidesPanel ? false : layoutShowPanelSidebar,
    layoutShowSecondarySidebar:
      chatZoomedIn || panelMaximized || pluginHidesSecondarySidebar
        ? false
        : layoutShowSecondarySidebar,
    layoutShowWorkPages: panelMaximized ? false : true,
    panelMaximized,
  };
};

export default useWorkbench;
