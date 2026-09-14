/*
 * @Author: lazychun
 * @Date: 2026-09-14 15:48:02
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 15:48:02
 */
import action from "./action/en_US";
import ai from "./ai/en_US";
import asset from "./asset/en_US";
import bespokePlugin from "./bespokePlugin/en_US";
import block from "./block/en_US";
import chat from "./chat/en_US";
import common from "./common/en_US";
import components from "./components/en_US";
import db from "./db/en_US";
import dbSource from "./dbSource/en_US";
import extensions from "./extensions/en_US";
import fatPpt from "./fatPpt/en_US";
import file from "./file/en_US";
import filter from "./filter/en_US";
import frame from "./frame/en_US";
import funcs from "./funcs/en_US";
import manage from "./manage/en_US";
import markdown from "./markdown/en_US";
import panel from "./panel/en_US";
import primarySidebar from "./primarySidebar/en_US";
import query from "./query/en_US";
import run from "./run/en_US";
import search from "./search/en_US";
import settings from "./settings/en_US";
import systemData from "./systemData/en_US";
import time from "./time/en_US";
import unit from "./unit/en_US";
import user from "./user/en_US";
import validate from "./validate/en_US";
import workbench from "./workbench/en_US";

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
  locale: "en",
};

export default intlValue;
