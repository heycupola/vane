import { parseUrl } from "./input";

/** Where alerts can go. They carry news about a project, so never over plain http. */
export function parseAlertUrl(value: string): string | null {
  const url = value.length <= 2048 ? parseUrl(value) : null;
  return url?.startsWith("https://") ? url : null;
}

/** A message in the shape its receiver reads. Keep in step with `body` in apps/edge/src/alert.rs. */
export function alertBody(url: string, text: string): Record<string, unknown> {
  const { hostname } = new URL(url);
  if (hostname === "hooks.slack.com") {
    // Slack reads <…> as a link or a mention.
    return {
      text: text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"),
    };
  }
  if (hostname === "discord.com" || hostname === "discordapp.com") {
    return { content: text, allowed_mentions: { parse: [] } };
  }
  return { text };
}

/** Whether the address took the message. */
export async function sendAlert(url: string, text: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Vane/1.0 (+https://github.com/heycupola/vane)",
      },
      body: JSON.stringify(alertBody(url, text)),
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    await response.body?.cancel();
    return response.ok;
  } catch {
    return false;
  }
}
