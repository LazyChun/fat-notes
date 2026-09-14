/*
 * @Author: lazychun
 * @Date: 2026-09-14 15:47:56
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 15:47:56
 */
import action from "./action/zh_CN";
import ai from "./ai/zh_CN";
import asset from "./asset/zh_CN";
import bespokePlugin from "./bespokePlugin/zh_CN";
import block from "./block/zh_CN";
import chat from "./chat/zh_CN";
import common from "./common/zh_CN";
import components from "./components/zh_CN";
import db from "./db/zh_CN";
import dbSource from "./dbSource/zh_CN";
import extensions from "./extensions/zh_CN";
import fatPpt from "./fatPpt/zh_CN";
import file from "./file/zh_CN";
import filter from "./filter/zh_CN";
import frame from "./frame/zh_CN";
import funcs from "./funcs/zh_CN";
import manage from "./manage/zh_CN";
import markdown from "./markdown/zh_CN";
import panel from "./panel/zh_CN";
import primarySidebar from "./primarySidebar/zh_CN";
import query from "./query/zh_CN";
import run from "./run/zh_CN";
import search from "./search/zh_CN";
import settings from "./settings/zh_CN";
import systemData from "./systemData/zh_CN";
import time from "./time/zh_CN";
import unit from "./unit/zh_CN";
import user from "./user/zh_CN";
import validate from "./validate/zh_CN";
import workbench from "./workbench/zh_CN";

type IntlValueFunc = (value?: string | boolean | number) => string;

type IntlConfig = {
  [key: string]: string | IntlValueFunc;
  locale: string;
};

const intlValue: IntlConfig = {
  ...action,
  ...ai,
  ...asset,
  ...bespokePlugin,
  ...block,
  ...chat,
  ...common,
  ...components,
  ...db,
  ...dbSource,
  ...extensions,
  ...fatPpt,
  ...file,
  ...filter,
  ...frame,
  ...funcs,
  ...manage,
  ...markdown,
  ...panel,
  ...primarySidebar,
  ...query,
  ...run,
  ...search,
  ...settings,
  ...systemData,
  ...time,
  ...unit,
  ...user,
  ...validate,
  ...workbench,
  locale: "zh-cn",
};

export default  intlValue;
