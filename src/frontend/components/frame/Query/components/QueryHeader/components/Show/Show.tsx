import React, { useContext } from "react";
import { Icon, Tip } from "components";
import { QueryContext } from "../../../query";
import { IconType } from "enums";
import { useI18n } from "hooks";

const Show = () => {
  const { query, updateQuery } = useContext(QueryContext);
  const i18n = useI18n();
  const hanldeShow = (show: boolean) => {
    updateQuery({ ...query, show });
  };
  return (
    <div style={{ width: 22, height: 22 }}>
      <Tip
        text={
          query.show
            ? i18n.text("query.show.hide")
            : i18n.text("query.show.display")
        }
      >
        <Icon
          onClick={() => hanldeShow(!query.show)}
          button
          size={16}
          type={query.show ? IconType.EYE : IconType.EYE_CLOSED}
        />
      </Tip>
    </div>
  );
};

export default Show;
