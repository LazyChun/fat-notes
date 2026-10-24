/*
 * Output panel — displays host console logs and each bespoke plugin's
 * backend stdout/stderr, similar to VSCode's OUTPUT view.
 *
 * Log sources
 *   • Host / plugin frontend  — captured via the global `console` patch
 *     installed in `useInit.patchConsoleOnce` and appended to the built-in
 *     "Application" channel. Routine plugin load/unload traces are left in
 *     DevTools only so they do not flood this channel.
 *   • Plugin backend         — emitted by Python subprocess reader threads
 *     in `pluginBackendService._emit_log` and pushed over the /app/msg
 *     WebSocket as a `pluginLog` message.
 *
 * Each source shows up as a channel selectable in `OutputActions` at the top
 * of the panel header; the selected channel's entries are rendered by
 * `OutputLogList`.
 */
import React, { useEffect, useMemo } from "react";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onEnsurePluginChannel } from "reducers/frame/outputSlice";
import { OutputLogList, OutputActions } from "./components";
import styles from "./Output.less";

const OutputComponent: React.FC = () => {
  const dispatch = useAppDispatch();
  const plugins = useAppSelector((state) => state.bespokePlugin.plugins);

  // Keep a channel per active plugin so users can pick a plugin in the
  // dropdown even before any log has arrived.
  useEffect(() => {
    plugins.forEach((p) => {
      dispatch(onEnsurePluginChannel({ pluginId: p.id, name: p.name || p.id }));
    });
  }, [plugins, dispatch]);

  const channels = useAppSelector((state) => state.output.channels);
  const activeChannelId = useAppSelector(
    (state) => state.output.activeChannelId,
  );
  const filter = useAppSelector((state) => state.output.filter);
  const minLevel = useAppSelector((state) => state.output.minLevel);

  const activeChannel = useMemo(
    () => channels[activeChannelId] || null,
    [channels, activeChannelId],
  );

  return (
    <div className={styles.container}>
      <OutputLogList
        channel={activeChannel}
        filter={filter}
        minLevel={minLevel}
      />
    </div>
  );
};

const Output = OutputComponent as React.FC & {
  Actions: typeof OutputActions;
};
Output.Actions = OutputActions;

export default Output;
