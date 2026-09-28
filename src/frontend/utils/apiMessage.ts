/** 后端报错会随语言变化，这两处逻辑要同时认中文和英文。 */

export const isFlowNotFoundMessage = (message?: string | null): boolean => {
  const text = message || "";
  return text.includes("flow not found") || text.includes("流程不存在");
};

export const isComponentMissingMessage = (message?: string | null): boolean => {
  const text = message || "";
  return (
    text.includes("组件不存在") || text.includes("component does not exist")
  );
};
