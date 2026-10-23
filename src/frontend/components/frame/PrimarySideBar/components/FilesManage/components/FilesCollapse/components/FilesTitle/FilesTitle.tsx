import React, { useEffect, useState } from "react";
import styles from "./FilesTitle.less";
import classNames from "classnames";
import { Dropdown } from "antd";
import { CheckOutlined, PlusOutlined, SwapOutlined } from "@ant-design/icons";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import {
  onCreateBook,
  onFetchBooks,
  onLoadCatalogs,
  onNewPending,
  onSwitchBook,
} from "reducers/book/bookSlice";
import { useAppDispatch, useAppSelector } from "reducers/store";

const renderMenuLabel = (text: string, mark?: React.ReactNode) => (
  <span className={styles.itemLabel}>
    <span className={styles.mark}>{mark}</span>
    <span className={styles.itemText} title={text}>
      {text}
    </span>
  </span>
);

const FilesTitle = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const books = useAppSelector((state) => state.book.books);
  const currentBook = useAppSelector((state) => state.book.currentBook);
  const bookSwitching = useAppSelector((state) => state.book.bookSwitching);
  const bookLabel = currentBook || i18n.text("common.book.label");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    dispatch(onFetchBooks());
  }, [dispatch]);

  const handleReload = () => {
    dispatch(onLoadCatalogs({ noLoading: false }));
  };
  const handleNew = () => {
    dispatch(onNewPending(undefined));
  };
  const handleSwitch = (name: string) => {
    if (!name || name === currentBook || bookSwitching) {
      return;
    }
    dispatch(onSwitchBook(name));
  };
  const handleCreate = () => {
    if (bookSwitching) {
      return;
    }
    dispatch(onCreateBook());
  };

  const stopHeaderToggle = (event: React.MouseEvent) => {
    event.stopPropagation();
  };

  return (
    <div className={classNames(styles.container)}>
      <Dropdown
        trigger={["click"]}
        placement="bottomLeft"
        classNames={{ root: styles.overlay }}
        onOpenChange={setMenuOpen}
        menu={{
          selectable: true,
          selectedKeys: currentBook ? [currentBook] : [],
          items: [
            ...books.map((name) => ({
              key: name,
              label: renderMenuLabel(
                name,
                name === currentBook ? <CheckOutlined /> : null,
              ),
              disabled: bookSwitching,
              onClick: () => handleSwitch(name),
            })),
            ...(books.length
              ? [{ type: "divider" as const, key: "book-divider" }]
              : []),
            {
              key: "new-book",
              label: renderMenuLabel(
                i18n.text("common.header.menu.file.newBook"),
                <PlusOutlined />,
              ),
              disabled: bookSwitching,
              onClick: () => handleCreate(),
            },
          ],
        }}
      >
        <div
          className={classNames(styles.bookTrigger, {
            [styles.opened]: menuOpen,
          })}
          title={bookLabel}
          onClick={stopHeaderToggle}
          onMouseDown={stopHeaderToggle}
        >
          <span className={styles.bookChip}>
            <span className={styles.bookName}>{bookLabel}</span>
            <span className={classNames(styles.switchIcon, "filesButton")}>
              <SwapOutlined />
            </span>
          </span>
        </div>
      </Dropdown>
      <div
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
        }}
        className={classNames(styles.buttons, "filesButton")}
      >
        <Tip placement={"bottom"} text={i18n.text("common.newFile")}>
          <Icon
            onClick={() => handleNew()}
            type={IconType.NEW_FILE}
            button={true}
            size={16}
          />
        </Tip>

        <Tip placement={"bottom"} text={i18n.text("common.explorer")}>
          <Icon
            onClick={() => {
              handleReload();
            }}
            type={IconType.REFRESH}
            button={true}
            size={16}
          />
        </Tip>
      </div>
    </div>
  );
};

export default FilesTitle;
