import { useEffect, useState } from "react";
import requests from "@/utils/requests";

// 拉取 ffmpeg 可用输出格式。后台仍在准备时接口会等待同一次安装。
const useFfmpegOutputFormats = (url: string) => {
  const [formats, setFormats] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const resp = await requests.get<string[]>(url);
        if (
          !cancelled &&
          resp?.isOk &&
          Array.isArray(resp.data)
        ) {
          setFormats(resp.data.filter((x) => typeof x === "string" && x.trim()));
        }
      } catch (e) {
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url]);

  return { formats, loading };
};

export default useFfmpegOutputFormats;
