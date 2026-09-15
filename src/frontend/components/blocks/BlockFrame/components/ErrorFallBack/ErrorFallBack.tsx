import React from "react";
import { FallbackProps } from "react-error-boundary";
interface ErrorFallBackProps extends FallbackProps {}

// 组件错误回退组件
const ErrorFallBack = ({ error, resetErrorBoundary }: ErrorFallBackProps) => {
  return (
    <div>
      <p>Failed to load block:</p>
      <pre>{error.message}</pre>
      <button onClick={resetErrorBoundary}>Try again</button>
    </div>
  );
};

export default ErrorFallBack;
