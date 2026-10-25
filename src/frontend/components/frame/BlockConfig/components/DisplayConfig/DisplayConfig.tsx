import React from "react";
import styles from "./DisplayConfig.less";
import classNames from "classnames";
import {
  SearchOptions,
  TextDisplay,
  MarkdownDisplay,
  GroupDisplay,
  DbSourceDisplay,
  BlockPanelDisplay,
  FunctionPanelDisplay,
  FuncRenderDisplay,
  ModalDisplay,
  DrawerDisplay,
  MessageDisplay,
  NotificationDisplay,
  TabsDisplay,
  SceneDisplay,
  SplitterDisplay,
  CarouselDisplay,
  TableDisplay,
  HeatDisplay,
  RadarDisplay,
  CandlestickDisplay,
  LineDisplay,
  PieDisplay,
  IFrameDisplay,
  ExcelDisplay,
  WordDisplay,
  PptDisplay,
  PdfDisplay,
  SpiderDisplay,
  ScreenTaskDisplay,
  EtlDagDisplay,
  ThinkDisplay,
  RichTextDisplay,
  InputDisplay,
  DatePickerDisplay,
  SwitchDisplay,
  FormDisplay,
  SelectDisplay,
  MulitSelectDisplay,
  SliderDisplay,
  RadioDisplay,
  CheckboxDisplay,
  AutoCompleteDisplay,
  ColorPickerDisplay,
  CascaderDisplay,
  RateDisplay,
  QrcodeDisplay,
  ClockDisplay,
  PicDisplay,
  VideoDisplay,
  ButtonDisplay,
  FilterDisplay,
  CodeDisplay,
  TerminalDisplay,
} from "./components";
import TimeFilterDisplay from "./components/TimeFilterDisplay/TimeFilterDisplay";
import VariableDisplay from "./components/VariableDisplay/VariableDisplay";
import { Switch, Case } from "react-if";
import { useAppSelector } from "reducers/store";
import { BlockType } from "enums";
import {
  getRegKey,
  getBlockDisplayConfigs,
  subscribe,
} from "@/pluginSdk/registry";
import type { BlockDisplayConfigDef } from "@/pluginSdk/types";

interface DisplayConfigProps {}

// 展示配置
const DisplayConfig = (props: DisplayConfigProps) => {
  const currentBlock = useAppSelector((state) => state.blockEdit.currentBlock);
  const [pluginConfigVersion, setPluginConfigVersion] = React.useState(0);
  React.useEffect(() => {
    const d = subscribe(() => setPluginConfigVersion((v) => v + 1));
    return () => d.dispose();
  }, []);
  const blockType = currentBlock?.type;
  const pluginDisplayConfigs = React.useMemo(
    () => getBlockDisplayConfigs(blockType),
    [pluginConfigVersion, blockType],
  );
  return (
    <div className={classNames(styles.container)}>
      <SearchOptions />
      <Switch>
        <Case condition={currentBlock?.type === BlockType.group}>
          <GroupDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.text}>
          <TextDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.markdown}>
          <MarkdownDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.dbSource}>
          <DbSourceDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.blockPanel}>
          <BlockPanelDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.mainPanel}>
          <BlockPanelDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.secondaryPanel}>
          <BlockPanelDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.primarySidebar}>
          <BlockPanelDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.statusBar}>
          <BlockPanelDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.menuBar}>
          <BlockPanelDisplay />
        </Case>

        <Case condition={currentBlock?.type === BlockType.functionPanel}>
          <FunctionPanelDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.functionRender}>
          <FuncRenderDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.modal}>
          <ModalDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.drawer}>
          <DrawerDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.message}>
          <MessageDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.notification}>
          <NotificationDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.form}>
          <FormDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.tabs}>
          <TabsDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.scene}>
          <SceneDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.splitter}>
          <SplitterDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.carousel}>
          <CarouselDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.table}>
          <TableDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.heat}>
          <HeatDisplay />
        </Case>

        <Case condition={currentBlock?.type === BlockType.radar}>
          <RadarDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.candlestick}>
          <CandlestickDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.line}>
          <LineDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.pie}>
          <PieDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.iframe}>
          <IFrameDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.excel}>
          <ExcelDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.word}>
          <WordDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.ppt}>
          <PptDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.pdf}>
          <PdfDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.qrcode}>
          <QrcodeDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.clock}>
          <ClockDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.pic}>
          <PicDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.video}>
          <VideoDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.spider}>
          <SpiderDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.screenTask}>
          <ScreenTaskDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.etlDag}>
          <EtlDagDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.think}>
          <ThinkDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.rickText}>
          <RichTextDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.input}>
          <InputDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.datePicker}>
          <DatePickerDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.switch}>
          <SwitchDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.radio}>
          <RadioDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.checkbox}>
          <CheckboxDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.select}>
          <SelectDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.mulitSelect}>
          <MulitSelectDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.autoComplete}>
          <AutoCompleteDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.slider}>
          <SliderDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.colorPicker}>
          <ColorPickerDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.cascader}>
          <CascaderDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.rate}>
          <RateDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.button}>
          <ButtonDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.filter}>
          <FilterDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.timeFilter}>
          <TimeFilterDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.variable}>
          <VariableDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.code}>
          <CodeDisplay />
        </Case>
        <Case condition={currentBlock?.type === BlockType.terminal}>
          <TerminalDisplay />
        </Case>
      </Switch>
      {pluginDisplayConfigs.map((item: BlockDisplayConfigDef) => (
        <div
          key={getRegKey(item) || item.id}
          className={styles.pluginContainer}
        >
          {item.render()}
        </div>
      ))}
    </div>
  );
};

export default DisplayConfig;
