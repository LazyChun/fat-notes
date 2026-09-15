import React from "react";
import classNames from "classnames";
import MDEditor from "@uiw/react-md-editor";
import styles from "./SlideDeck.less";

interface SlideDeckProps {
  slides: string[];
  currentIndex: number;
  darkMode?: boolean;
}

const SlideDeck = (props: SlideDeckProps) => {
  const { slides, currentIndex, darkMode } = props;
  const currentSlide = slides[currentIndex] || "";
  return (
    <div
      className={classNames(styles.preview, {
        [styles.previewDark]: darkMode,
      })}
      data-color-mode={darkMode ? "dark" : "light"}
    >
      <div className={styles.slide}>
        <MDEditor.Markdown source={currentSlide} />
      </div>
    </div>
  );
};

export default SlideDeck;
