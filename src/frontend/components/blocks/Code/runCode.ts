import { isJsBindingName } from "@/utils/codeReturn";

export interface CodeLogLine {
  level: "log" | "info" | "warn" | "error" | "system";
  text: string;
}

export interface CodeRunResult {
  ok: boolean;
  result: unknown;
  logs: CodeLogLine[];
  error: string;
}

const SANDBOX_HTML = `<!doctype html>
<meta charset="utf-8">
<script>
function formatArg(value) {
  if (typeof value === "string") return value;
  if (value === undefined) return "undefined";
  try { return JSON.stringify(value); } catch (e) { return String(value); }
}
function pushLog(logs, level, args) {
  var parts = [];
  for (var i = 0; i < args.length; i++) parts.push(formatArg(args[i]));
  logs.push({ level: level, text: parts.join(" ") });
}
function reply(payload) {
  try {
    parent.postMessage(payload, "*");
  } catch (e) {
    var safe = payload;
    try {
      safe = JSON.parse(JSON.stringify(payload));
    } catch (err) {
      safe = { type: "fat-code-result", ok: false, result: null, logs: payload.logs || [], error: String(e) };
    }
    parent.postMessage(safe, "*");
  }
}
window.addEventListener("message", function (event) {
  var data = event.data || {};
  if (data.type !== "fat-code-run") return;
  var logs = [];
  var consoleProxy = {
    log: function () { pushLog(logs, "log", arguments); },
    info: function () { pushLog(logs, "info", arguments); },
    warn: function () { pushLog(logs, "warn", arguments); },
    error: function () { pushLog(logs, "error", arguments); }
  };
  var params = data.params || {};
  var names = data.names || [];
  var values = names.map(function (name) { return params[name]; });
  var wrapped = '"use strict";\\nreturn (async () => {\\n' + String(data.code || "") + '\\n})();';
  try {
    var argNames = ["params", "console"].concat(names);
    var fn = new Function(argNames.join(","), wrapped);
    Promise.resolve(fn.apply(null, [params, consoleProxy].concat(values))).then(function (value) {
      reply({ type: "fat-code-result", ok: true, result: value === undefined ? null : value, logs: logs, error: "" });
    }, function (err) {
      reply({ type: "fat-code-result", ok: false, result: null, logs: logs, error: String(err && err.stack || err) });
    });
  } catch (err) {
    reply({ type: "fat-code-result", ok: false, result: null, logs: logs, error: String(err && err.stack || err) });
  }
});
</script>`;

// 在不带同源权限的 iframe 里跑用户 JavaScript，console 输出回传给终端
export const runJavaScript = (
  code: string,
  params: Record<string, unknown>,
  timeoutMs = 15000,
) => {
  return new Promise<CodeRunResult>((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.display = "none";
    let settled = false;
    const finish = (result: CodeRunResult) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      iframe.remove();
      resolve(result);
    };
    const timer = window.setTimeout(() => {
      finish({ ok: false, result: null, logs: [], error: "timeout" });
    }, timeoutMs);
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow) return;
      const data = event.data;
      if (!data || data.type !== "fat-code-result") return;
      finish({
        ok: !!data.ok,
        result: data.result ?? null,
        logs: Array.isArray(data.logs) ? data.logs : [],
        error: String(data.error || ""),
      });
    };
    window.addEventListener("message", onMessage);
    iframe.srcdoc = SANDBOX_HTML;
    iframe.onload = () => {
      const names = Object.keys(params || {}).filter((name) =>
        isJsBindingName(name),
      );
      iframe.contentWindow?.postMessage(
        { type: "fat-code-run", code, params, names },
        "*",
      );
    };
    document.body.appendChild(iframe);
  });
};
