import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, expect, test, vi } from "vitest";
import { useProjectChat, type Comment } from "../hooks/use-comments";
import { CHAT_RETENTION_MS } from "../lib/chat-retention";
import CommentThread from "../components/review/CommentThread";

const now = Date.now();

const first: Comment = {
  id: "first",
  body: "hello",
  timestamp: null,
  createdAt: new Date(now - 3 * 60 * 1000).toISOString(),
  author: { name: "Priyanka" },
};
const second: Comment = {
  ...first,
  id: "second",
  body: "why",
  createdAt: new Date(now - 2 * 60 * 1000).toISOString(),
};
const third: Comment = {
  ...second,
  id: "third",
  createdAt: new Date(now - 60 * 1000).toISOString(),
};

class FakeSocket {
  static OPEN = 1;
  static CONNECTING = 0;
  readyState = FakeSocket.CONNECTING;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;

  open() {
    this.readyState = FakeSocket.OPEN;
    this.onopen?.();
  }
  send(data: string) {
    this.sent.push(data);
  }
  receive(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("chat sends over WebSocket and catches up on reconnect without HTTP requests", async () => {
  vi.useFakeTimers();
  const sockets: FakeSocket[] = [];
  vi.stubGlobal(
    "WebSocket",
    class extends FakeSocket {
      constructor() {
        super();
        sockets.push(this);
      }
    },
  );
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  const { result, unmount } = renderHook(() =>
    useProjectChat("project", [first]),
  );
  act(() => sockets[0].open());
  expect(JSON.parse(sockets[0].sent[0])).toEqual({
    type: "sync",
    after: { createdAt: first.createdAt, id: first.id },
  });

  let submitted: Promise<void> | undefined;
  act(() => {
    submitted = result.current.sendComment({ body: "why" });
  });
  const outgoing = JSON.parse(sockets[0].sent[1]);
  expect(outgoing).toMatchObject({ type: "message", body: "why" });
  await act(async () => {
    sockets[0].receive({ type: "message", comment: second });
    sockets[0].receive({
      type: "ack",
      requestId: outgoing.requestId,
      comment: second,
    });
    await submitted;
  });
  expect(result.current.comments).toEqual([first, second]);

  act(() => {
    sockets[0].receive({ type: "message", comment: third });
    sockets[0].receive({ type: "sync", comments: [second], hasMore: true });
  });
  expect(JSON.parse(sockets[0].sent.at(-1)!)).toEqual({
    type: "sync",
    after: { createdAt: second.createdAt, id: second.id },
  });

  act(() => sockets[0].close());
  expect(result.current.status).toBe("offline");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  act(() => sockets[1].open());
  expect(JSON.parse(sockets[1].sent[0])).toEqual({
    type: "sync",
    after: { createdAt: third.createdAt, id: third.id },
  });
  expect(result.current.status).toBe("online");
  expect(fetchMock).not.toHaveBeenCalled();
  unmount();
});

test("chat removes each message after 12 hours without making a request", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  const expiring = {
    ...first,
    createdAt: new Date(now - CHAT_RETENTION_MS + 1000).toISOString(),
  };
  const sockets: FakeSocket[] = [];
  vi.stubGlobal(
    "WebSocket",
    class extends FakeSocket {
      constructor() {
        super();
        sockets.push(this);
      }
    },
  );
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  const { result, unmount } = renderHook(() =>
    useProjectChat("project", [expiring, second]),
  );
  expect(result.current.comments).toHaveLength(2);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(1001);
  });
  expect(result.current.comments).toEqual([second]);
  expect(fetchMock).not.toHaveBeenCalled();
  unmount();
});

test("chat loads older messages through a bounded page", async () => {
  const sockets: FakeSocket[] = [];
  vi.stubGlobal("WebSocket", class extends FakeSocket {
    constructor() { super(); sockets.push(this); }
  });
  const older = { ...first, id: "older", body: "older note", createdAt: new Date(now - 4 * 60 * 1000).toISOString() };
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ comments: [older], hasMore: false }),
  });
  vi.stubGlobal("fetch", fetchMock);
  render(<CommentThread projectId="project" comments={[first]} hasOlder />);
  expect(createAgent().snapshot().some((entry) => entry.label === "Load older messages")).toBe(true);
  await userEvent.click(screen.getByRole("button", { name: "Load older messages" }));
  await waitFor(() => expect(screen.getByText("older note")).toBeTruthy());
  expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("beforeId=first"));
  expect(screen.queryByRole("button", { name: "Load older messages" })).toBeNull();
});

test("chat composer sends with Enter and keeps multiline messages intact", async () => {
  const sockets: FakeSocket[] = [];
  vi.stubGlobal(
    "WebSocket",
    class extends FakeSocket {
      constructor() {
        super();
        sockets.push(this);
      }
    },
  );
  render(<CommentThread projectId="project" comments={[first]} />);
  act(() => sockets[0].open());
  expect(
    screen.getByText("Each message disappears after 12 hours."),
  ).toBeTruthy();

  const labels = createAgent()
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
    .map((entry) => entry.label);
  expect(labels).toContain("Message");
  expect(labels).toContain("Send");
  expect(labels.every(Boolean)).toBe(true);

  const message = screen.getByRole("textbox", { name: "Message" });
  await userEvent.type(message, "First line{shift>}{enter}{/shift}Second line");
  expect((message as HTMLTextAreaElement).value).toBe(
    "First line\nSecond line",
  );
  await userEvent.keyboard("{enter}");
  const outgoing = JSON.parse(sockets[0].sent.at(-1)!);
  expect(outgoing).toMatchObject({
    type: "message",
    body: "First line\nSecond line",
  });

  act(() => {
    sockets[0].receive({
      type: "ack",
      requestId: outgoing.requestId,
      comment: { ...second, body: outgoing.body },
    });
  });
  await waitFor(() => expect((message as HTMLTextAreaElement).value).toBe(""));
});

test("chat keeps a draft while reconnecting and enables Send when live", async () => {
  const sockets: FakeSocket[] = [];
  vi.stubGlobal(
    "WebSocket",
    class extends FakeSocket {
      constructor() {
        super();
        sockets.push(this);
      }
    },
  );
  render(<CommentThread projectId="project" comments={[]} />);

  const message = screen.getByRole("textbox", { name: "Message" });
  const send = screen.getByRole("button", { name: "Send" });
  await userEvent.type(message, "Check the next cut");
  expect(send.hasAttribute("disabled")).toBe(true);

  act(() => sockets[0].open());
  expect(send.hasAttribute("disabled")).toBe(false);
  act(() => sockets[0].close());
  expect(send.hasAttribute("disabled")).toBe(true);
  expect((message as HTMLTextAreaElement).value).toBe("Check the next cut");
});
