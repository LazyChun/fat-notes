/*
 * Byte format utilities
 */

/**
 * Format bytes to human readable string
 * @param bytes The number of bytes
 * @param decimals The number of decimal places
 * @returns Formatted string (e.g. "1.5 MB")
 */
function formatBytes(bytes: number, decimals = 2) {
  if (!+bytes) return "0 Bytes";

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export default { formatBytes };
