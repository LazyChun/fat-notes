import React, { useEffect, useMemo, useRef } from "react";
import styles from "./SettingsPage.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchSystemDataConf } from "reducers/settings/systemDataSlice";
import {
  fetchIcons,
  fetchValidateRules,
  fetchAddBarLayouts,
} from "reducers/settings/componentConfSlice";
import { Switch, Case, Default } from "react-if";
import { ErrorBoundary } from "react-error-boundary";
import { getSettingsPage, subscribe } from "@/pluginSdk/registry";
import {
  BasicSettings,
  BigScreenSettings,
  FileExportSettings,
  ColorSettings,
  ComponentStyleSettings,
  IconsSettings,
  AddBarSettings,
  LanguageSettings,
  SystemI18nTextsSettings,
  SystemMembersSettings,
  SystemTagsSettings,
  SystemVariablesSettings,
  ValidateRulesSettings,
} from "./componets";

export interface SettingsPageProps {}

const SettingsPage = (props: SettingsPageProps) => {
  const dispatch = useAppDispatch();
  const {
    activeCatalogKey,
    didLoad,
    loading,
    variables,
    tags,
    members,
    i18nTexts,
  } = useAppSelector((s) => s.systemData);
  const {
    didLoadValidateRules,
    didLoadIcons,
    loadingValidateRules,
    loadingIcons,
    validateRules,
    icons,
    didLoadAddBarLayouts,
    loadingAddBarLayouts,
    addBarLayouts,
  } = useAppSelector((s) => s.componentConf);
  const didTryFetchRef = useRef(false);
  const didTryFetchValidateRulesRef = useRef(false);
  const didTryFetchIconsRef = useRef(false);
  const didTryFetchAddBarLayoutsRef = useRef(false);

  const kind = useMemo(
    () => activeCatalogKey || "systemData.variables",
    [activeCatalogKey],
  );

  useEffect(() => {
    if (didLoad) return;
    if (loading) return;
    if (
      variables.length > 0 ||
      tags.length > 0 ||
      members.length > 0 ||
      i18nTexts.length > 0
    ) {
      return;
    }
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchSystemDataConf());
  }, [
    didLoad,
    dispatch,
    loading,
    members.length,
    tags.length,
    variables.length,
    i18nTexts.length,
  ]);

  useEffect(() => {
    if (kind !== "components.validateRules") return;
    if (didLoadValidateRules) return;
    if (loadingValidateRules) return;
    if (validateRules.length > 0) return;
    if (didTryFetchValidateRulesRef.current) return;
    didTryFetchValidateRulesRef.current = true;
    dispatch(fetchValidateRules());
  }, [
    didLoadValidateRules,
    dispatch,
    kind,
    loadingValidateRules,
    validateRules.length,
  ]);

  useEffect(() => {
    if (kind !== "components.icons") return;
    if (didLoadIcons) return;
    if (loadingIcons) return;
    if (icons.length > 0) return;
    if (didTryFetchIconsRef.current) return;
    didTryFetchIconsRef.current = true;
    dispatch(fetchIcons());
  }, [didLoadIcons, dispatch, icons.length, kind, loadingIcons]);

  useEffect(() => {
    if (kind !== "components.addBar") return;
    if (didLoadAddBarLayouts) return;
    if (loadingAddBarLayouts) return;
    if (addBarLayouts.length > 0) return;
    if (didTryFetchAddBarLayoutsRef.current) return;
    didTryFetchAddBarLayoutsRef.current = true;
    dispatch(fetchAddBarLayouts());
  }, [
    addBarLayouts.length,
    didLoadAddBarLayouts,
    dispatch,
    kind,
    loadingAddBarLayouts,
  ]);

  const [registryVersion, setRegistryVersion] = React.useState(0);
  useEffect(() => {
    const sub = subscribe(() => setRegistryVersion((v) => v + 1));
    return () => sub.dispose();
  }, []);

  const isPluginPage = kind.startsWith("plugin.");
  const pluginPageId = isPluginPage ? kind.slice(7) : "";
  const pluginPage = useMemo(
    () => (isPluginPage ? getSettingsPage(pluginPageId) : null),
    [isPluginPage, pluginPageId, registryVersion],
  );

  return (
    <div className={styles.container}>
      <Switch>
        <Case condition={kind === "basic.serverPort"}>
          <BasicSettings />
        </Case>
        <Case condition={kind === "basic.language"}>
          <LanguageSettings />
        </Case>
        <Case condition={kind === "basic.colors"}>
          <ColorSettings />
        </Case>
        <Case condition={kind === "basic.componentStyle"}>
          <ComponentStyleSettings />
        </Case>
        <Case condition={kind === "basic.bigScreen"}>
          <BigScreenSettings />
        </Case>
        <Case condition={kind === "basic.fileExport"}>
          <FileExportSettings />
        </Case>
        <Case condition={isPluginPage}>
          {pluginPage ? (
            <ErrorBoundary fallback={<div>Plugin settings error</div>}>
              {pluginPage.render()}
            </ErrorBoundary>
          ) : (
            <div>Plugin settings not found</div>
          )}
        </Case>
        <Case condition={kind === "components.validateRules"}>
          <ValidateRulesSettings />
        </Case>
        <Case condition={kind === "components.icons"}>
          <IconsSettings />
        </Case>
        <Case condition={kind === "components.addBar"}>
          <AddBarSettings />
        </Case>
        <Case condition={kind === "systemData.tags"}>
          <SystemTagsSettings />
        </Case>
        <Case condition={kind === "systemData.members"}>
          <SystemMembersSettings />
        </Case>
        <Case condition={kind === "systemData.i18nTexts"}>
          <SystemI18nTextsSettings />
        </Case>
        <Case condition={true}>
          <SystemVariablesSettings />
        </Case>
      </Switch>
    </div>
  );
};

export default SettingsPage;
