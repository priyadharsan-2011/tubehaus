import { next, rewrite } from "@vercel/functions";

const BACKEND_PREFIXES = [
  "/api/",
  "/companion/",
  "/vi/",
  "/vi_webp/",
  "/ggpht/",
  "/sb/",
  "/cap/",
  "/sub/",
  "/feed/channel/",
  "/feed/playlist/",
  "/feed/private",
  "/feed/webhook/",
];

const BACKEND_EXACT = new Set(["/videoplayback", "/plog"]);

function isBackendRequest(url) {
  const { pathname, searchParams } = url;
  if (BACKEND_EXACT.has(pathname)) return true;
  if (pathname.endsWith("/latest_version")) return true;
  if (searchParams.has("classic")) return true;
  return BACKEND_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export default function proxy(request) {
  const url = new URL(request.url);
  if (!isBackendRequest(url)) {
    return next();
  }

  const rawBackend = (process.env.TUBEHAUS_BACKEND_URL || "").trim().replace(/\/+$/, "");
  if (!rawBackend) {
    return new Response(
      JSON.stringify({
        error: "TubeHaus backend is not configured. Set TUBEHAUS_BACKEND_URL in Vercel Environment Variables.",
      }),
      {
        status: 503,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  let target;
  try {
    target = new URL(url.pathname + url.search, rawBackend);
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid TUBEHAUS_BACKEND_URL configured on Vercel." }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  return rewrite(target);
}
