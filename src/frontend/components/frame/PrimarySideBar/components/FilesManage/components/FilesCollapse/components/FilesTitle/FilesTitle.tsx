import React, { useEffect } from "react";
import styles from "./FilesTitle.less";
import classNames from "classnames";
import { Dropdown } from "antd";
import { SwapOutlined } from "@ant-design/icons";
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

const FilesTitle = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const books = useAppSelector((state) => state.book.books);
  const currentBook = useAppSelector((state) => state.book.currentBook);
  const bookSwitching = useAppSelector((state) => state.book.bookSwitching);
  const bookLabel = currentBook || i18n.text("common.book.label");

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
        menu={{
          items: [
            ...books.map((name) => ({
              key: name,
              label: name,
              extra: name === currentBook ? "✓" : "",
              disabled: bookSwitching,
              onClick: () => handleSwitch(name),
            })),
            ...(books.length
              ? [{ type: "divider" as const, key: "book-divider" }]
              : []),
            {
              key: "new-book",
              label: i18n.text("common.header.menu.file.newBook"),
              disabled: bookSwitching,
              onClick: () => handleCreate(),
            },
          ],
        }}
      >
        <div
          className={styles.bookTrigger}
          title={bookLabel}
          onClick={stopHeaderToggle}
          onMouseDown={stopHeaderToggle}
        >
          <span className={styles.bookName}>{bookLabel}</span>
          <span className={classNames(styles.switchIcon, "filesButton")}>
            <SwapOutlined />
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
