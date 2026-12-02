import { describe, expect, it } from "vitest";
import { appendMessage, applyPresence, bumpChat, clearUnread, incrementUnread } from "./chatUtils";

const chat = (id, extra = {}) => ({
  _id: id,
  users: [{ _id: "u1", name: "One" }],
  unreadCount: {},
  ...extra,
});

describe("chat cache helpers", () => {
  it("moves the updated chat to the front without mutating the input", () => {
    const list = [chat("a"), chat("b"), chat("c")];
    const message = { _id: "m1", createdAt: "2026-01-01T10:00:00.000Z" };

    const next = bumpChat(list, "c", message);

    expect(next.map((item) => item._id)).toEqual(["c", "a", "b"]);
    expect(next[0].latestMessage).toBe(message);
    expect(list[0]._id).toBe("a");
  });

  it("leaves the list untouched when the chat is unknown", () => {
    const list = [chat("a")];
    expect(bumpChat(list, "missing", { _id: "m1" })).toBe(list);
  });

  it("appends a message only once", () => {
    const message = { _id: "m1" };
    const once = appendMessage([], message);

    expect(once).toEqual([message]);
    expect(appendMessage(once, message)).toBe(once);
    expect(appendMessage(once, {})).toBe(once);
  });

  it("increments and clears unread counters per user", () => {
    const updated = incrementUnread(chat("a"), "u1");
    expect(updated.unreadCount.u1).toBe(1);
    expect(incrementUnread(updated, "u1").unreadCount.u1).toBe(2);
    expect(clearUnread(updated, "u1").unreadCount.u1).toBe(0);
  });

  it("applies presence to every matching member", () => {
    const list = [chat("a"), chat("b")];
    const next = applyPresence(list, "u1", { isOnline: true });

    expect(next[0].users[0].isOnline).toBe(true);
    expect(next[1].users[0].isOnline).toBe(true);
    expect(list[0].users[0].isOnline).toBeUndefined();
  });
});
