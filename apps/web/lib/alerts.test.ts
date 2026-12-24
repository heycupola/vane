import { expect, test } from "bun:test";
import { alertBody, parseAlertUrl } from "./alerts";

test("alerts only go to public https addresses", () => {
  expect(parseAlertUrl("https://hooks.slack.com/services/T/B/x")).toBe(
    "https://hooks.slack.com/services/T/B/x",
  );
  for (const value of ["", "http://acme.com/hook", "https://localhost/hook", "https://10.0.0.1/"]) {
    expect(parseAlertUrl(value)).toBeNull();
  }
});

test("each receiver gets its own shape", () => {
  expect(alertBody("https://hooks.slack.com/services/T/B/x", "<!channel> & co")).toEqual({
    text: "&lt;!channel&gt; &amp; co",
  });
  expect(alertBody("https://discord.com/api/webhooks/1/x", "@everyone")).toEqual({
    content: "@everyone",
    allowed_mentions: { parse: [] },
  });
  expect(alertBody("https://acme.com/hook", "a < b")).toEqual({ text: "a < b" });
});
