import React, { useEffect } from "react";
import classNames from "classnames";
import styles from "./FatTabs.less";
import { Tabs, TabsProps } from "antd";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  closestCenter,
  DndContext,
  PointerSensor,
  useSensor,
} from "@dnd-kit/core";
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { TabItem } from "./components";
import { useSafeState } from "ahooks";

type TabsItem = NonNullable<TabsProps["items"]>[number];

interface FatTabsProps extends TabsProps {
  sortable?: boolean;
  onSortEnd?: (items: TabsItem[]) => void;
}

const FatTabs = (props: FatTabsProps) => {
  const { sortable, onSortEnd, ...restProps } = props;
  const { items: dItems } = restProps;

  const sensor = useSensor(PointerSensor, {
    activationConstraint: { distance: 10 },
  });

  const [items, setItems] = useSafeState<NonNullable<TabsProps["items"]>>(
    dItems ?? [],
  );

  useEffect(() => {
    setItems(dItems ?? []);
  }, [dItems]);

  // 拖拽结束
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (active.id !== over?.id) {
      const activeIndex = items.findIndex((i) => i.key === active.id);
      const overIndex = items.findIndex((i) => i.key === over?.id);
      const newItems = arrayMove(items, activeIndex, overIndex);
      setItems(newItems);
      onSortEnd?.(newItems);
    }
  };

  if (!sortable) {
    return (
      <Tabs
        {...restProps}
        className={classNames(styles.container, restProps.className)}
      />
    );
  }
  return (
    <Tabs
      {...restProps}
      className={classNames(styles.container, restProps.className)}
      items={items}
      renderTabBar={(tabBarProps, DefaultTabBar) => (
        <DndContext
          sensors={[sensor]}
          onDragEnd={onDragEnd}
          collisionDetection={closestCenter}
        >
          <SortableContext
            items={items.map((i) => i.key)}
            strategy={horizontalListSortingStrategy}
          >
            <DefaultTabBar {...tabBarProps}>
              {(node) => (
                <TabItem {...node.props} key={node.key}>
                  {node}
                </TabItem>
              )}
            </DefaultTabBar>
          </SortableContext>
        </DndContext>
      )}
    />
  );
};

export default FatTabs;
