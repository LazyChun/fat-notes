/*
 * Data query config components exposed to bespoke plugins via
 * `sdk.remoteComponents.DataQueryCommon`. Mirrors the barrel pattern of
 * DisplayConfig/components/Common.
 *
 * All entries are controlled components (item + onUpdateConfig) or a Context
 * required when rendering sub-components standalone. Plugin authors must wrap
 * standalone sub-components with QueryContext.Provider.
 */
import QueriesSelector from "@/components/frame/QueriesSelector/QueriesSelector";
import Query from "@/components/frame/Query/Query";
import { QueryContext } from "@/components/frame/Query/components/query";
import {
  QueryHeader,
  MetricSelector,
  FuncOperations,
  ExpressionInput,
  QueryOptions,
  TableQueryConfig,
} from "@/components/frame/Query/components";
import {
  AddQuery,
  AddExpression,
} from "@/components/frame/QueriesSelector/components";

export {
  QueriesSelector,
  Query,
  QueryContext,
  QueryHeader,
  MetricSelector,
  FuncOperations,
  ExpressionInput,
  QueryOptions,
  TableQueryConfig,
  AddQuery,
  AddExpression,
};
