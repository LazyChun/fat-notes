/** 向上查找拥有指定类名的最近祖先（含自身） */
const findParentElementByClassName = (
  className: string,
  element?: Element | null,
): Element | null => {
  if (!element) {
    return null;
  }
  return element.closest(`.${className}`);
};

export default {
  findParentElementByClassName,
};
