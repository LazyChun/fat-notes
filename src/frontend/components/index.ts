/*
 * @Author: lazychun
 * @Date: 2026-09-14 02:00:04
 * @Last Modified by: zhangchun
 * @Last Modified time: 2026-09-15 12:32:54
 */
import PluginSlot, {
  ActivityBarSlot,
  PrimarySidebarSlot,
  PanelTabsSlot,
  FooterSlot,
  RouteSlot,
  WorkbenchSlot,
  BlockTypeSlot,
  getBespokePrimarySidebarView,
  getPluginActivityBarItem,
  getPrimarySidebarView,
  listPluginWorkbenchPages,
} from "./plugin/PluginSlot/PluginSlot";
import ValidForm from "./common/ValidForm/ValidForm";
import ChartEmpty from "./common/ChartEmpty/ChartEmpty";
import ChartTooltip from "./common/ChartTooltip/ChartTooltip";
import Tip from "./common/Tip/Tip";
import Icon from "./icons/Icon";
import HighLightText from "./common/HighLightText/HighLightText";
import EllipsisText from "./common/EllipsisText/EllipsisText";
import SquareLabel from "./common/SquareLabel/SquareLabel";
import PaginationSelect from "./common/PaginationSelect/PaginationSelect";
import PrimaryCollapse from "./common/PrimaryCollapse/PrimaryCollapse";
import LevelTree from "./common/LevelTree/LevelTree";
import FatForm from "./common/FatForm/FatForm";
import RightMenu from "./common/RightMenu/RightMenu";
import ResizableSidebar from "./common/ResizableSidebar/ResizableSidebar";
import FullScreenDrawer from "./common/FullScreenDrawer/FullScreenDrawer";
import SearchBox from "./common/SearchBox/SearchBox";
import ColorSelector from "./common/ColorSelector/ColorSelector";
import IconButton from "./common/IconButton/IconButton";
import IconSelector from "./common/IconSelector/IconSelector";
import MulitHighLight from "./common/MulitHighLight/MulitHightLight";
import MulitHighLightInput from "./common/MulitHighLightInput/MulitHighLightInput";
import FatTable from "./common/FatTable/FatTable";
import FatTabs from "./common/FatTabs/FatTabs";
import FatModal from "./common/FatModal/FatModal";
import FatFilter from "./common/FatFilter/FatFilter";
import OperatorSelector from "./common/OperatorSelector/OperatorSelector";
import TableColsSettings from "./common/TableColsSettings/TableColsSettings";
import DbIcon from "./common/DbIcon/DbIcon";
import DsTableColsSettings from "./common/DsTableColsSettings/DsTableColsSettings";
import TimeSelector from "./common/TimeSelector/TimeSelector";
import SelectInput from "./common/SelectInput/SelectInput";
import FatEChart from "./common/FatEChart/FatEChart";
import VisualMapLegend from "./common/VisualMapLegend/VisualMapLegend";
import DashLine from "./common/DashLine/DashLine";
import CronSelector from "./common/CronSelector/CronSelector";
import CronSecondSelector from "./common/CronSecondSelector/CronSecondSelector";
import FatJsonEditor from "./common/FatJsonEditor/FatJsonEditor";
import FatRichTextEditor from "./common/FatRichTextEditor/FatRichTextEditor";
import FatRadioGroup from "./common/FatRadioGroup/FatRadioGroup";
import FatFlow, { FatFlowHandle } from "./common/FatFlow/FatFlow";
import FatPortal from "./common/FatPortal/FatPortal";
import EasyVarInput from "./common/EasyVarInput/EasyVarInput";
import VarInput from "./common/VarInput/VarInput";
import BlockForm from "./common/BlockForm/BlockForm";
import FatPPT from "./common/FatPPT/FatPPT";
import FatTag from "./common/FatTag/FatTag";
// frame 组件（迁移自 fat-notes biz）
import Header from "./frame/Header/Header";
import Panel from "./frame/Panel/Panel";
import ActivityBar from "./frame/ActivityBar/ActivityBar";
import Workbench from "./frame/Workbench/Workbench";
import PrimarySideBar from "./frame/PrimarySideBar/PrimarySideBar";
import SecondarySideBar from "./frame/SecondarySideBar/SecondarySideBar";
import WorkPages from "./frame/WorkPages/WorkPages";
import BlocksBoard from "./frame/BlocksBoard/BlocksBoard";
import BigScreenStage from "./frame/BigScreen/BigScreenStage";
import InitFrame from "./frame/InitFrame/InitFrame";
import AddBlockSidebar from "./frame/AddBlockSidebar/AddBlockSidebar";
import BlockConfig from "./frame/BlockConfig/BlockConfig";
import DatabasePage from "./frame/DatabasePage/DatabasePage";
import EntitySelector from "./frame/EntitySelector/EntitySelector";
import Query from "./frame/Query/Query";
import QueriesSelector from "./frame/QueriesSelector/QueriesSelector";
import UnitsModal from "./frame/UnitsModal/UnitsModal";
import AboutModal from "./frame/AboutModal/AboutModal";
import BookManageDrawer from "./frame/BookManageDrawer/BookManageDrawer";
import BlockModal from "./frame/BlockModal/BlockModal";
import UnitSelector from "./frame/UnitSelector/UnitSelector";
import ActionsModal from "./frame/ActionsModal/ActionsModal";
import BlockActions from "./frame/BlockActions/BlockActions";
import BlockFlow from "./frame/BlockFlow/BlockFlow";
import AiSettingsPage from "./frame/AiSettingsPage/AiSettingsPage";
import SettingsPage from "./frame/SettingsPage/SettingsPage";
import AlertPage from "./frame/AlertPage/AlertPage";
import TagsSelector from "./frame/TagsSelector/TagsSelector";
import FuncsPage from "./frame/FuncsPage/FuncsPage";
import ExtensionsPage from "./frame/ExtensionsPage/ExtensionsPage";
import I18nTextSelector from "./frame/I18nTextSelector/I18nTextSelector";
import CustomPage from "./frame/CustomPage/CustomPage";
import CacheImg from "./frame/CacheImg/CacheImg";
import FatAgentChat from "./frame/FatAgentChat/FatAgentChat";
import FatChatPage from "./frame/FatChatPage/FatChatPage";
import Output from "./frame/Output/Output";
import Terminal from "./frame/Terminal/Terminal";
import AssetsPage from "./frame/AssetsPage/AssetsPage";
import RunPage from "./frame/RunPage/RunPage";
import Footer from "./frame/Footer/Footer";

export {
  PluginSlot,
  ChartEmpty,
  ChartTooltip,
  getBespokePrimarySidebarView,
  getPluginActivityBarItem,
  getPrimarySidebarView,
  listPluginWorkbenchPages,
  ActivityBarSlot,
  PrimarySidebarSlot,
  PanelTabsSlot,
  FooterSlot,
  RouteSlot,
  WorkbenchSlot,
  BlockTypeSlot,
  ValidForm,
  Tip,
  Icon,
  HighLightText,
  EllipsisText,
  SquareLabel,
  PaginationSelect,
  PrimaryCollapse,
  LevelTree,
  FatForm,
  RightMenu,
  ResizableSidebar,
  FullScreenDrawer,
  SearchBox,
  ColorSelector,
  IconButton,
  IconSelector,
  MulitHighLight,
  MulitHighLightInput,
  FatTable,
  FatTabs,
  FatModal,
  FatFilter,
  OperatorSelector,
  TableColsSettings,
  DbIcon,
  DsTableColsSettings,
  TimeSelector,
  SelectInput,
  FatEChart,
  VisualMapLegend,
  DashLine,
  CronSelector,
  CronSecondSelector,
  FatJsonEditor,
  FatRichTextEditor,
  FatRadioGroup,
  FatFlow,
  FatPortal,
  EasyVarInput,
  VarInput,
  BlockForm,
  FatPPT,
  FatTag,
  Header,
  Panel,
  ActivityBar,
  Workbench,
  PrimarySideBar,
  SecondarySideBar,
  WorkPages,
  BlocksBoard,
  BigScreenStage,
  InitFrame,
  AddBlockSidebar,
  BlockConfig,
  DatabasePage,
  EntitySelector,
  Query,
  QueriesSelector,
  UnitsModal,
  AboutModal,
  BookManageDrawer,
  BlockModal,
  UnitSelector,
  ActionsModal,
  BlockActions,
  BlockFlow,
  AiSettingsPage,
  SettingsPage,
  AlertPage,
  TagsSelector,
  FuncsPage,
  ExtensionsPage,
  I18nTextSelector,
  CustomPage,
  CacheImg,
  FatAgentChat,
  FatChatPage,
  Output,
  Terminal,
  AssetsPage,
  RunPage,
  Footer,
};

// blocks 组件（迁移自 fat-notes widgets）
export * from "./blocks";

export type { FatFlowHandle };
