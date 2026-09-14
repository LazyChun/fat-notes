/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:39:17
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-15 00:41:29
 */
import { configureStore } from "@reduxjs/toolkit";
import frameReducer from "./frame/frameSlice";
import settingsReducer from "./settings/settingsSlice";
import workReducer from "./frame/workSlice";
import bookReducer from "./book/bookSlice";
import boardReducer from "./board/boardSlice";
import dbReducer from "./frame/dbSlice";
import dbRowsReducer from "./frame/dbRowsSlice";
import unitReducer from "./frame/unitSlice";
import frameActionReducer from "./frame/actionSlice";
import eventReducer from "./frame/eventSlice";
import flowReducer from "./flow/flowSlice";
import aiReducer from "./settings/aiSlice";
import systemDataReducer from "./settings/systemDataSlice";
import componentConfReducer from "./settings/componentConfSlice";
import authReducer from "./auth/authSlice";
import userReducer from "./user/userSlice";
import funcReducer from "./func/funcSlice";
import extensionReducer from "./extension/extensionSlice";
import skillReducer from "./extension/skillSlice";
import extensionVersionReducer from "./extension/extensionVersionSlice";
import extensionInstallReducer from "./extension/extensionInstallSlice";
import bespokePluginReducer from "./extension/bespokePluginSlice";
import appReducer from "./app/appSlice";
import searchReducer from "./search/searchSlice";
import contentSearchReducer from "./search/contentSearchSlice";
import routerReducer from "./router/routerSlice";
import agentReducer from "./agent/agentSlice";
import terminalReducer from "./frame/terminalSlice";
import outputReducer from "./frame/outputSlice";
import workspaceReducer from "./frame/workspaceSlice";
import assetReducer from "./asset/assetSlice";
import runReducer from "./run/runSlice";
import quickInputReducer from "./block/quickInputSlice";
import dsReducer from "./block/dsSlice";
import blockReducer from "./block/blockSlice";
import blockActionReducer from "./block/blockActionSlice";
import blockEditReducer from "./block/blockEditSlice";
import blockModalReducer from "./blockModal/blockModalSlice";

import { TypedUseSelectorHook, useDispatch, useSelector } from "react-redux";

const store = configureStore({
  reducer: {
    frame: frameReducer,
    settings: settingsReducer,
    ai: aiReducer,
    quickInput: quickInputReducer,
    systemData: systemDataReducer,
    componentConf: componentConfReducer,
    auth: authReducer,
    user: userReducer,
    workFrame: workReducer,
    func: funcReducer,
    extension: extensionReducer,
    skill: skillReducer,
    extensionVersion: extensionVersionReducer,
    extensionInstall: extensionInstallReducer,
    bespokePlugin: bespokePluginReducer,
    app: appReducer,
    search: searchReducer,
    contentSearch: contentSearchReducer,
    router: routerReducer,
    book: bookReducer,
    board: boardReducer,
    db: dbReducer,
    dbRows: dbRowsReducer,
    unit: unitReducer,
    frameAction: frameActionReducer,
    eventAction: eventReducer,
    flow: flowReducer,
    agent: agentReducer,
    terminal: terminalReducer,
    output: outputReducer,
    workspace: workspaceReducer,
    asset: assetReducer,
    run: runReducer,
    ds: dsReducer,
    block: blockReducer,
    blockAction: blockActionReducer,
    blockEdit: blockEditReducer,
    blockModal: blockModalReducer,
  },
  middleware: (getDefaultMiddlewar) =>
    getDefaultMiddlewar({
      // 关闭redux序列化检测
      serializableCheck: false,
    }),
});

export default store;

// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof store.getState>;
// Inferred type: {posts: PostsState, comments: CommentsState, users: UsersState}
export type AppDispatch = typeof store.dispatch;

export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
export const useAppDispatch = () => useDispatch<AppDispatch>();
