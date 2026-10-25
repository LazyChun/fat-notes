import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./Block.less";
import { Switch, Case, Default } from "react-if";
import {
  Text,
  Markdown,
  DbSource,
  Group,
  BlockPanel,
  MainPanel,
  SecondaryPanel,
  PrimarySidebar,
  StatusBar,
  MenuBar,
  FunctionPanel,
  FunctionRender,
  Modal,
  Drawer,
  Message,
  Notification,
  Tabs,
  Scene,
  IFrame,
  Excel,
  Word,
  Ppt,
  Pdf,
  Image,
  Video,
  Qrcode,
  Clock,
  Splitter,
  Carousel,
  FTable,
  Heat,
  Radar,
  Candlestick,
  Line,
  Pie,
  Spider,
  EtlDag,
  ScreenTask,
  Think,
  RichText,
  Input,
  DatePicker,
  SwitchWidget,
  Form,
  Select,
  MulitSelect,
  Rate,
  Slider,
  ColorPicker,
  RadioWidget,
  CheckboxWidget,
  AutoCompleteWidget,
  Cascader,
  ButtonWidget,
  Filter,
  TimeFilter,
  Variable,
  Code,
} from "../";
import Terminal from "../Terminal/Terminal";
import { BlockType } from "enums";
import { BlockContext } from "contexts";
import { block } from "utils";
import { BlockTypeSlot } from "components";
export interface BlockProps {
  item: Blocksboard.BlockItem;
  inConfig?: boolean;
  readonly?: boolean;
  allLinklines?: Block.LinkLine[];
  wrapId: string;
  rowHeight: number;
  boardId: string;
  draggableField?: string;
}

// 组件
const BlockInstance = (props: BlockProps) => {
  const {
    item,
    allLinklines,
    inConfig,
    readonly,
    wrapId,
    rowHeight,
    draggableField,
    boardId,
  } = props;
  const viewItem = useMemo(() => block.withLegacyCommonOptions(item), [item]);
  const itemType = viewItem.type;

  return (
    <BlockContext.Provider
      value={{
        inConfig,
        readonly,
        item: viewItem,
        allLinklines,
        wrapId,
        rowHeight,
        draggableField,
        boardId,
      }}
    >
      <Switch>
        <Case condition={itemType === BlockType.text}>
          <Text item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.markdown}>
          <Markdown item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.dbSource}>
          <DbSource item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.group}>
          <Group item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.blockPanel}>
          <BlockPanel item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.mainPanel}>
          <MainPanel item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.secondaryPanel}>
          <SecondaryPanel item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.primarySidebar}>
          <PrimarySidebar item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.statusBar}>
          <StatusBar item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.menuBar}>
          <MenuBar item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.functionPanel}>
          <FunctionPanel item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.functionRender}>
          <FunctionRender item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.modal}>
          <Modal item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.drawer}>
          <Drawer item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.message}>
          <Message item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.notification}>
          <Notification item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.tabs}>
          <Tabs item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.scene}>
          <Scene item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.iframe}>
          <IFrame item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.excel}>
          <Excel item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.word}>
          <Word item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.ppt}>
          <Ppt item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.pdf}>
          <Pdf item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.qrcode}>
          <Qrcode item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.pic}>
          <Image item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.video}>
          <Video item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.splitter}>
          <Splitter item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.carousel}>
          <Carousel item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.table}>
          <FTable item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.clock}>
          <Clock item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.heat}>
          <Heat item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.radar}>
          <Radar item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.candlestick}>
          <Candlestick item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.line}>
          <Line item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.pie}>
          <Pie item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.spider}>
          <Spider item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.etlDag}>
          <EtlDag item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.screenTask}>
          <ScreenTask item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.think}>
          <Think item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.rickText}>
          <RichText item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.input}>
          <Input item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.datePicker}>
          <DatePicker item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.switch}>
          <SwitchWidget item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.select}>
          <Select item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.mulitSelect}>
          <MulitSelect item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.radio}>
          <RadioWidget item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.checkbox}>
          <CheckboxWidget item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.autoComplete}>
          <AutoCompleteWidget item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.slider}>
          <Slider item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.form}>
          <Form item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.rate}>
          <Rate item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.colorPicker}>
          <ColorPicker item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.cascader}>
          <Cascader item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.button}>
          <ButtonWidget item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.filter}>
          <Filter item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.timeFilter}>
          <TimeFilter item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.variable}>
          <Variable item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.code}>
          <Code item={viewItem} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.terminal}>
          <Terminal item={viewItem} inConfig={inConfig} />
        </Case>
        {/* 后续组件 */}
        <Case condition={itemType === BlockType.topo}></Case>
        <Default>
          <BlockTypeSlot
            type={itemType}
            config={viewItem.options}
            item={viewItem}
            inConfig={inConfig}
          />
        </Default>
      </Switch>
    </BlockContext.Provider>
  );
};

BlockInstance.Text = Text;

export default BlockInstance;
