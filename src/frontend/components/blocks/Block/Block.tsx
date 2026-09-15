import React from "react";
import classNames from "classnames";
import styles from "./Block.less";
import { Switch, Case, Default } from "react-if";
import {
  Text,
  Markdown,
  DbSource,
  Group,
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
  Qrcode,
  Splitter,
  Rank,
  Ratio,
  FTable,
  Heat,
  Radar,
  Candlestick,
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
} from "../";
import { BlockType } from "enums";
import { BlockContext } from "contexts";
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
  const itemType = item.type;

  return (
    <BlockContext.Provider
      value={{
        inConfig,
        readonly,
        item,
        allLinklines,
        wrapId,
        rowHeight,
        draggableField,
        boardId,
      }}
    >
      <Switch>
        <Case condition={itemType === BlockType.text}>
          <Text item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.markdown}>
          <Markdown item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.dbSource}>
          <DbSource item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.group}>
          <Group item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.mainPanel}>
          <MainPanel item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.secondaryPanel}>
          <SecondaryPanel item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.primarySidebar}>
          <PrimarySidebar item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.statusBar}>
          <StatusBar item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.menuBar}>
          <MenuBar item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.functionPanel}>
          <FunctionPanel item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.functionRender}>
          <FunctionRender item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.modal}>
          <Modal item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.drawer}>
          <Drawer item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.message}>
          <Message item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.notification}>
          <Notification item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.tabs}>
          <Tabs item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.scene}>
          <Scene item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.iframe}>
          <IFrame item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.excel}>
          <Excel item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.word}>
          <Word item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.ppt}>
          <Ppt item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.pdf}>
          <Pdf item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.qrcode}>
          <Qrcode item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.pic}>
          <Image item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.splitter}>
          <Splitter item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.table}>
          <FTable item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.clock}></Case>
        <Case condition={itemType === BlockType.heat}>
          <Heat item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.radar}>
          <Radar item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.candlestick}>
          <Candlestick item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.spider}>
          <Spider item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.etlDag}>
          <EtlDag item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.screenTask}>
          <ScreenTask item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.think}>
          <Think item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.rickText}>
          <RichText item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.input}>
          <Input item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.datePicker}>
          <DatePicker item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.switch}>
          <SwitchWidget item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.select}>
          <Select item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.mulitSelect}>
          <MulitSelect item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.radio}>
          <RadioWidget item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.checkbox}>
          <CheckboxWidget item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.autoComplete}>
          <AutoCompleteWidget item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.slider}>
          <Slider item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.form}>
          <Form item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.rate}>
          <Rate item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.colorPicker}>
          <ColorPicker item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.cascader}>
          <Cascader item={item} inConfig={inConfig} />
        </Case>
        <Case condition={itemType === BlockType.button}>
          <ButtonWidget item={item} inConfig={inConfig} />
        </Case>
        {/* 后续组件 */}
        <Case condition={itemType === BlockType.topo}></Case>
        <Default>
          <BlockTypeSlot
            type={itemType}
            config={item.options}
            item={item}
            inConfig={inConfig}
          />
        </Default>
      </Switch>
    </BlockContext.Provider>
  );
};

BlockInstance.Text = Text;

export default BlockInstance;
