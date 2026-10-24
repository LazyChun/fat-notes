import React, { useState } from "react";
import { Button } from "antd";
import { FormattedMessage } from "react-intl";
import { useAppSelector } from "reducers/store";
import SearchMatchModal from "../SearchMatchModal/SearchMatchModal";
import styles from "./SearchMatchBtn.less";

interface SearchMatchBtnProps {
  item: Block.Item;
}

const SearchMatchBtn: React.FC<SearchMatchBtnProps> = (props) => {
  const { item } = props;
  const [open, setOpen] = useState(false);
  const board = useAppSelector((state) =>
    state.board.boards.find((candidate) => candidate.id === item.boardId),
  );
  const panel =
    board?.blocks?.find((block) => block.id === item.id) || item;
  const blocks = board?.blocks || [];

  return (
    <div
      className={styles.searchMatchBtn}
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <Button onClick={() => setOpen(true)}>
        <FormattedMessage
          id="block.functionPanel.searchMatch"
          defaultMessage="查询匹配"
        />
      </Button>
      <SearchMatchModal
        open={open}
        panel={panel}
        blocks={blocks}
        onClose={() => setOpen(false)}
      />
    </div>
  );
};

export default SearchMatchBtn;
