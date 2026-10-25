/**
 * 视频卡片：上传、地址解析、内嵌播放页识别
 */
import axios from "axios";
import { getServerBase } from "./serverInfo";
import { getRequestLocale } from "./requests";

const VIDEO_EXT = /\.(mp4|webm|ogg|ogv|mov|m4v)$/i;
const VIDEO_MIME = new Set([
  "video/mp4",
  "video/webm",
  "video/ogg",
  "video/quicktime",
  "video/x-m4v",
  "video/m4v",
]);

export const VIDEO_MAX_BYTES = 1024 * 1024 * 1024;

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

export type VideoEmbed =
  | { provider: "youtube"; id: string }
  | { provider: "bilibili"; kind: "bv" | "av"; id: string }
  | { provider: "vimeo"; id: string };

export interface VideoPlayback {
  autoplay?: boolean;
  loop?: boolean;
  muted?: boolean;
}

export const isVideoFile = (file: File) => {
  const name = file.name || "";
  if (VIDEO_EXT.test(name)) {
    return true;
  }
  return VIDEO_MIME.has((file.type || "").toLowerCase());
};

export const videoTooLarge = (file: File) => file.size > VIDEO_MAX_BYTES;

const withHttps = (raw: string) => {
  const text = raw.trim();
  if (/^https?:\/\//i.test(text)) {
    return text;
  }
  if (text.startsWith("//")) {
    return `https:${text}`;
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}([/:?#]|$)/i.test(text)) {
    return `https://${text}`;
  }
  return text;
};

const hostOf = (url: URL) => url.hostname.replace(/^www\./, "").toLowerCase();

const parseYouTube = (url: URL): VideoEmbed | null => {
  const host = hostOf(url);
  if (host === "youtu.be") {
    const id = (url.pathname.split("/").filter(Boolean)[0] || "").split("?")[0];
    return YT_ID.test(id) ? { provider: "youtube", id } : null;
  }
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    const fromQuery = url.searchParams.get("v") || "";
    if (YT_ID.test(fromQuery)) {
      return { provider: "youtube", id: fromQuery };
    }
    const parts = url.pathname.split("/").filter(Boolean);
    const marker = parts.findIndex(
      (part) => part === "embed" || part === "shorts" || part === "live",
    );
    const id = marker >= 0 ? parts[marker + 1] || "" : "";
    return YT_ID.test(id) ? { provider: "youtube", id } : null;
  }
  return null;
};

const parseBilibili = (url: URL): VideoEmbed | null => {
  const host = hostOf(url);
  if (host === "bilibili.com" || host === "m.bilibili.com") {
    const bv = url.pathname.match(/\/video\/(bv[0-9A-Za-z]{10})/i);
    if (bv) {
      return { provider: "bilibili", kind: "bv", id: `BV${bv[1].slice(2)}` };
    }
    const av = url.pathname.match(/\/video\/av(\d+)/i);
    if (av) {
      return { provider: "bilibili", kind: "av", id: av[1] };
    }
  }
  if (host === "player.bilibili.com") {
    const bvid = url.searchParams.get("bvid") || "";
    if (/^bv[0-9A-Za-z]{10}$/i.test(bvid)) {
      return { provider: "bilibili", kind: "bv", id: `BV${bvid.slice(2)}` };
    }
    const aid = url.searchParams.get("aid") || "";
    if (/^\d+$/.test(aid)) {
      return { provider: "bilibili", kind: "av", id: aid };
    }
  }
  return null;
};

const parseVimeo = (url: URL): VideoEmbed | null => {
  const host = hostOf(url);
  if (host !== "vimeo.com" && host !== "player.vimeo.com") {
    return null;
  }
  const parts = url.pathname.split("/").filter(Boolean);
  const id = [...parts].reverse().find((part) => /^\d{6,}$/.test(part));
  return id ? { provider: "vimeo", id } : null;
};

export const parseVideoEmbed = (raw?: string): VideoEmbed | null => {
  const text = withHttps(String(raw || ""));
  if (!/^https?:\/\//i.test(text)) {
    return null;
  }
  try {
    const url = new URL(text);
    return parseYouTube(url) || parseBilibili(url) || parseVimeo(url);
  } catch {
    return null;
  }
};

export const isAcceptableVideoUrl = (raw?: string) => {
  const text = withHttps(String(raw || ""));
  if (parseVideoEmbed(text)) {
    return true;
  }
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

export const normalizeVideoUrl = (raw: string) => withHttps(raw);

export const buildEmbedSrc = (embed: VideoEmbed, playback?: VideoPlayback) => {
  const autoplay = playback?.autoplay ? "1" : "0";
  const muted = playback?.muted || playback?.autoplay ? "1" : "0";
  if (embed.provider === "youtube") {
    const params = new URLSearchParams({
      rel: "0",
      modestbranding: "1",
      playsinline: "1",
      autoplay,
      mute: muted,
    });
    if (playback?.loop) {
      params.set("loop", "1");
      params.set("playlist", embed.id);
    }
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(embed.id)}?${params}`;
  }
  if (embed.provider === "bilibili") {
    const params = new URLSearchParams({
      high_quality: "1",
      danmaku: "0",
      autoplay,
    });
    if (embed.kind === "bv") {
      params.set("bvid", embed.id);
    } else {
      params.set("aid", embed.id);
    }
    return `https://player.bilibili.com/player.html?${params}`;
  }
  const params = new URLSearchParams({
    title: "0",
    byline: "0",
    portrait: "0",
    autoplay,
    muted,
    loop: playback?.loop ? "1" : "0",
  });
  return `https://player.vimeo.com/video/${encodeURIComponent(embed.id)}?${params}`;
};

export const videoCacheUrl = (cacheKey: string, ext: string) => {
  return `${getServerBase()}/app/cache/readCacheVideoByKey?cacheKey=${encodeURIComponent(cacheKey)}&ext=${encodeURIComponent(ext)}`;
};

/** 本地上传优先。返回可直接交给 video 标签的地址；内嵌页不走这里。 */
export const resolveVideoSrc = (video?: BlockOptions.Video) => {
  if (!video) {
    return "";
  }
  if (video.cacheKey && video.ext) {
    return videoCacheUrl(video.cacheKey, video.ext);
  }
  const url = String(video.url || "").trim();
  if (!url || parseVideoEmbed(url)) {
    return "";
  }
  return url;
};

export const uploadVideoFile = async (
  file: File,
  onProgress?: (percent: number) => void,
) => {
  const form = new FormData();
  form.append("file", file, file.name || "video.mp4");
  const resp = await axios.post<
    Resp<{ cacheKey: string; ext: string }>
  >(`${getServerBase()}/app/cache/uploadVideo`, form, {
    headers: { "X-Locale": getRequestLocale() },
    onUploadProgress: (event) => {
      if (!onProgress || !event.total) {
        return;
      }
      onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    },
  });
  const body = resp.data;
  if (!body?.isOk || !body.data?.cacheKey) {
    throw new Error(body?.message || "upload failed");
  }
  return body.data;
};
