/* Bot logger for harelbenor.com (Vercel Routing Middleware).
   Runs before page requests (not images, video or scripts). When the request comes from a known bot,
   an AI assistant, a link-preview fetcher or a script, it sends one "bot_fetch" event to PostHog
   ($lib = "portfolio-edge"). Normal browsers pass through untouched; the page's own stats cover them.
   Stored per bot request: the bot's name, the page it asked for, the ?r= tag, its declared user agent,
   what formats it accepts, country/city (from Vercel), and the network owner of its address
   (e.g. "Google LLC"). The raw IP address is never stored; requests are grouped by a daily hash.
   The response itself is never changed or delayed for people. */

const PH = { key: "phc_ttaN6sfZH2WiQRh6Aov6vqfhCvmcCQfoqGBPjjbxEm2p", url: "https://eu.i.posthog.com/batch/" };

/* [pattern, name, kind, owner] - first match wins */
const BOTS = [
  [/ChatGPT-User/i, "ChatGPT-User", "ai-assistant", "OpenAI"],
  [/OAI-SearchBot/i, "OAI-SearchBot", "ai-search", "OpenAI"],
  [/GPTBot/i, "GPTBot", "ai-crawler", "OpenAI"],
  [/Claude-User/i, "Claude-User", "ai-assistant", "Anthropic"],
  [/Claude-SearchBot/i, "Claude-SearchBot", "ai-search", "Anthropic"],
  [/ClaudeBot|anthropic-ai/i, "ClaudeBot", "ai-crawler", "Anthropic"],
  [/Perplexity-User/i, "Perplexity-User", "ai-assistant", "Perplexity"],
  [/PerplexityBot/i, "PerplexityBot", "ai-search", "Perplexity"],
  [/MistralAI-User/i, "MistralAI-User", "ai-assistant", "Mistral"],
  [/DuckAssistBot/i, "DuckAssistBot", "ai-assistant", "DuckDuckGo"],
  [/Google-Extended|GoogleOther|Google-CloudVertexBot/i, "GoogleOther", "ai-crawler", "Google"],
  [/Meta-ExternalAgent|Meta-ExternalFetcher/i, "Meta-ExternalAgent", "ai-crawler", "Meta"],
  [/Amazonbot/i, "Amazonbot", "ai-crawler", "Amazon"],
  [/Bytespider/i, "Bytespider", "ai-crawler", "ByteDance"],
  [/CCBot/i, "CCBot", "ai-crawler", "Common Crawl"],
  [/cohere-ai/i, "cohere-ai", "ai-crawler", "Cohere"],
  [/Firecrawl/i, "Firecrawl", "scraper-service", "Firecrawl"],
  [/Jina/i, "Jina Reader", "scraper-service", "Jina AI"],
  [/Diffbot/i, "Diffbot", "scraper-service", "Diffbot"],
  [/WhatsApp/i, "WhatsApp", "link-preview", "Meta"],
  [/facebookexternalhit|Facebot/i, "Facebook", "link-preview", "Meta"],
  [/LinkedInBot/i, "LinkedInBot", "link-preview", "LinkedIn"],
  [/Slackbot|Slack-ImgProxy/i, "Slackbot", "link-preview", "Slack"],
  [/TelegramBot/i, "TelegramBot", "link-preview", "Telegram"],
  [/Twitterbot/i, "Twitterbot", "link-preview", "X"],
  [/Discordbot/i, "Discordbot", "link-preview", "Discord"],
  [/SkypeUriPreview|MicrosoftPreview/i, "Microsoft preview", "link-preview", "Microsoft"],
  [/Googlebot|Google-InspectionTool|Storebot-Google/i, "Googlebot", "search", "Google"],
  [/bingbot|BingPreview/i, "Bingbot", "search", "Microsoft"],
  [/Applebot/i, "Applebot", "search", "Apple"],
  [/DuckDuckBot/i, "DuckDuckBot", "search", "DuckDuckGo"],
  [/YandexBot/i, "YandexBot", "search", "Yandex"],
  [/HeadlessChrome/i, "HeadlessChrome", "headless-browser", null],
  [/Playwright|Puppeteer|PhantomJS|Selenium/i, "Automation", "headless-browser", null],
  [/python-requests|python-httpx|aiohttp|Python-urllib|Scrapy/i, "Python script", "script", null],
  [/node-fetch|axios|undici|got\b|Node\.js/i, "Node script", "script", null],
  [/^curl|Wget|Go-http-client|Java\/|okhttp|libwww|HTTPie|PostmanRuntime|Deno/i, "HTTP tool", "script", null],
  [/bot\b|bot\/|crawler|spider|preview|fetcher|scanner|monitor/i, "Other bot", "other-bot", null],
];

function classify(ua) {
  if (!ua) return ["No user agent", "script", null];
  for (const [re, name, kind, owner] of BOTS) if (re.test(ua)) return [name, kind, owner];
  return null;
}

async function hash(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function networkOwner(ip) {
  if (!ip) return null;
  try {
    const r = await fetch("https://ipinfo.io/" + encodeURIComponent(ip) + "/org", { signal: AbortSignal.timeout(1500) });
    if (!r.ok) return null;
    return (await r.text()).trim().slice(0, 80) || null; // like "AS15169 Google LLC"
  } catch (e) { return null; }
}

async function report(request, hit) {
  const h = request.headers, url = new URL(request.url);
  const ua = h.get("user-agent") || "";
  const ip = (h.get("x-real-ip") || h.get("x-forwarded-for") || "").split(",")[0].trim();
  const day = new Date().toISOString().slice(0, 10);
  const [name, kind, owner] = hit;
  const org = kind === "browser" ? null : await networkOwner(ip);
  const city = h.get("x-vercel-ip-city");
  const props = {
    distinct_id: "bot-" + (await hash(ip + "|" + ua + "|" + day)),
    $process_person_profile: false,
    $lib: "portfolio-edge",
    $current_url: url.origin + url.pathname,
    $pathname: url.pathname,
    $host: url.host,
    method: request.method,
    bot: name, bot_kind: kind, bot_owner: owner,
    network: org,
    ref: (url.searchParams.get("r") || "").replace(/[^\w.-]/g, "").slice(0, 40) || null,
    ua: ua.slice(0, 220),
    accept: (h.get("accept") || "").slice(0, 120) || null,
    accept_language: (h.get("accept-language") || "").slice(0, 40) || null,
    referer: (h.get("referer") || "").slice(0, 160) || null,
    country: h.get("x-vercel-ip-country") || null,
    city: city ? decodeURIComponent(city) : null,
  };
  await fetch(PH.url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: PH.key, batch: [{ event: "bot_fetch", timestamp: new Date().toISOString(), properties: props }] }),
  });
}

export default function middleware(request, context) {
  try {
    const url = new URL(request.url);
    if (/[?&]me=1\b/.test(url.search)) return;
    let hit = classify(request.headers.get("user-agent") || "");
    /* llms.txt and the CV PDF are logged for every visitor, people included (no network lookup for people) */
    if (!hit && (url.pathname === "/llms.txt" || url.pathname.startsWith("/cv/"))) hit = ["Browser", "browser", null];
    if (!hit) return;
    const job = report(request, hit).catch(() => {});
    if (context && typeof context.waitUntil === "function") context.waitUntil(job);
    else return job.then(() => undefined);
  } catch (e) { /* never break the site */ }
}

export const config = {
  matcher: ["/((?!.*\\.(?:jpg|jpeg|png|webp|gif|svg|ico|mp4|webm|js|css|glb|gltf|bin|json|woff|woff2|ttf|map)$).*)"],
};
