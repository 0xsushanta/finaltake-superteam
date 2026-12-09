import assert from "node:assert/strict";
import test from "node:test";
import { parseChatEvent } from "../lib/chat-event.ts";
import { isAllowedWebSocketOrigin } from "../lib/ws-origin.ts";

test("WebSocket origin must match the configured app origin", () => {
  const app = "https://publisher.example.com";
  assert.equal(isAllowedWebSocketOrigin(app, app), true);
  assert.equal(isAllowedWebSocketOrigin("https://other.example.com", app), false);
  assert.equal(isAllowedWebSocketOrigin("http://publisher.example.com", app), false);
  assert.equal(isAllowedWebSocketOrigin(undefined, app), false);
  assert.equal(isAllowedWebSocketOrigin(app, undefined), false);
  assert.equal(isAllowedWebSocketOrigin("invalid", app), false);
});

test("chat parser rejects non-object JSON frames", () => {
  for (const frame of ["null", "[]", "42", "true", '"message"', "{"]) {
    assert.equal(parseChatEvent(frame), null);
  }
  assert.deepEqual(parseChatEvent('{"type":"sync","after":null}'), { type: "sync", after: null });
});
