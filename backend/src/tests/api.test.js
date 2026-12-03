import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { io as ioClient } from "socket.io-client";

let mongod;
let app;
let api;
let connectDb;
let disconnectDb;
let ensureIndexes;
let httpServer;
let io;
let socketUrl;

const password = "Password123!";
const user = (name, email) => ({ name, email, password });

const cookieFrom = (response) => {
  const header = response.headers["set-cookie"];
  if (!header) return "";
  return header.map((value) => value.split(";")[0]).join("; ");
};

const signup = async (payload) => {
  const response = await api.post("/api/auth/signup").send(payload);
  expect(response.status).toBe(200);
  expect(response.body.devOtp).toMatch(/^\d{6}$/);
  return response.body.devOtp;
};

const createAccount = async (payload) => {
  const otp = await signup(payload);
  const response = await api.post("/api/auth/signup/verify").send({ email: payload.email, otp });
  expect(response.status).toBe(201);
  return {
    ...response.body.user,
    accessToken: response.body.accessToken,
    cookie: cookieFrom(response),
  };
};

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.ACCESS_TOKEN_SECRET = "test-access-secret-that-is-long-enough-123456";
  process.env.REFRESH_TOKEN_PEPPER = "test-refresh-pepper-that-is-long-enough-123456";
  process.env.OTP_PEPPER = "test-otp-pepper-that-is-long-enough";
  process.env.FRONTEND_URL = "http://localhost:5173";
  process.env.FRONTEND_URLS = "http://localhost:5173";
  // Keep the suite independent from whatever is in the developer's local .env.
  process.env.EMAIL_FROM = "no-reply@inkwell.test";
  process.env.BREVO_API_KEY = "";

  mongod = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongod.getUri("inkwell_test");

  ({ connectDb, disconnectDb } = await import("../lib/db.js"));
  ({ ensureIndexes } = await import("../lib/indexes.js"));
  const createApp = (await import("../app.js")).default;

  await connectDb();
  await ensureIndexes({ strict: true });
  app = createApp();
  api = request(app);

  const http = (await import("node:http")).default;
  const { buildIo, initSockets } = await import("../sockets/index.js");
  httpServer = http.createServer(app);
  io = initSockets(buildIo(httpServer));
  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  socketUrl = `http://127.0.0.1:${httpServer.address().port}`;
});

afterAll(async () => {
  if (io) await new Promise((resolve) => io.close(resolve));
  else if (httpServer?.listening) await new Promise((resolve) => httpServer.close(resolve));
  await disconnectDb();
  await mongod.stop();
});

const openSocket = (token) =>
  new Promise((resolve, reject) => {
    const socket = ioClient(socketUrl, {
      auth: token ? { token } : {},
      transports: ["websocket"],
      reconnection: false,
      forceNew: true,
    });
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error("socket connect timeout"));
    }, 5000);
    socket.once("connect", () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once("connect_error", (error) => {
      clearTimeout(timer);
      socket.close();
      reject(error);
    });
  });

const emitAck = (socket, event, payload) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ack for ${event}`)), 5000);
    socket.emit(event, payload, (response) => {
      clearTimeout(timer);
      resolve(response);
    });
  });

describe("auth", () => {
  it("rejects NoSQL injection and malformed bodies", async () => {
    const injection = await api.post("/api/auth/login").send({ email: { $ne: null }, password });
    expect(injection.status).toBe(422);

    const junk = await api.post("/api/auth/login").send({ email: "a@b.co", password, extra: 1 });
    expect(junk.status).toBe(422);
  });

  it("signs up, verifies the OTP, and returns an access token", async () => {
    const account = await createAccount(user("Alice", "Alice@Example.test"));
    expect(account.email).toBe("alice@example.test");
    expect(account.accessToken).toBeTruthy();
    expect(account.password).toBeUndefined();

    const me = await api.get("/api/auth/me").set("Authorization", `Bearer ${account.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("alice@example.test");
  });

  it("returns 401 for invalid or missing tokens", async () => {
    expect((await api.get("/api/auth/me")).status).toBe(401);
    expect((await api.get("/api/auth/me").set("Authorization", "Bearer nonsense")).status).toBe(
      401,
    );
  });

  it("rotates refresh tokens and revokes the session on logout", async () => {
    const account = await createAccount(user("Bob", "bob@example.test"));

    const refreshed = await api.post("/api/auth/refresh").set("Cookie", account.cookie);
    expect(refreshed.status).toBe(200);
    const rotatedCookie = cookieFrom(refreshed);
    expect(rotatedCookie).not.toBe(account.cookie);

    // The old cookie must not work after rotation.
    expect((await api.post("/api/auth/refresh").set("Cookie", account.cookie)).status).toBe(401);

    const logout = await api.post("/api/auth/logout").set("Cookie", rotatedCookie);
    expect(logout.status).toBe(200);
    expect((await api.post("/api/auth/refresh").set("Cookie", rotatedCookie)).status).toBe(401);
  });

  it("logs in with the correct password only", async () => {
    const bad = await api
      .post("/api/auth/login")
      .send({ email: "alice@example.test", password: "wrong-password" });
    expect(bad.status).toBe(401);

    const good = await api.post("/api/auth/login").send({ email: "ALICE@example.test", password });
    expect(good.status).toBe(200);
    expect(good.body.accessToken).toBeTruthy();
    expect(good.body.user.password).toBeUndefined();
  });
});

describe("chat authorization", () => {
  it("blocks non-members and enforces group admin rules", async () => {
    const alice = await createAccount(user("Alice Two", "alice2@example.test"));
    const bob = await createAccount(user("Bob Two", "bob2@example.test"));
    const carol = await createAccount(user("Carol Two", "carol2@example.test"));
    const dave = await createAccount(user("Dave Two", "dave2@example.test"));

    const direct = await api
      .post("/api/chat/accesschat")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ userId: bob._id });
    expect(direct.status).toBe(200);

    // Carol is not in the direct chat.
    const denied = await api
      .get(`/api/message/${direct.body._id}`)
      .set("Authorization", `Bearer ${carol.accessToken}`);
    expect(denied.status).toBe(404);

    const group = await api
      .post("/api/chat/creategroupchat")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ chatName: "Study Group", groupMembers: [bob._id, carol._id] });
    expect(group.status).toBe(201);

    const hijack = await api
      .put("/api/chat/renamegroupchat")
      .set("Authorization", `Bearer ${carol.accessToken}`)
      .send({ chatId: group.body._id, chatName: "Hijacked" });
    expect(hijack.status).toBe(403);

    const addByMember = await api
      .put("/api/chat/addtogroup")
      .set("Authorization", `Bearer ${bob.accessToken}`)
      .send({ chatId: group.body._id, userId: dave._id });
    expect(addByMember.status).toBe(403);

    const adminLeaves = await api
      .put("/api/chat/removefromgroup")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ chatId: group.body._id, userId: alice._id });
    expect(adminLeaves.status).toBe(400);

    const transfer = await api
      .put("/api/chat/transferadmin")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ chatId: group.body._id, userId: bob._id });
    expect(transfer.status).toBe(200);
    expect(transfer.body.groupAdmin._id).toBe(bob._id);

    const nowLeaves = await api
      .put("/api/chat/removefromgroup")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ chatId: group.body._id, userId: alice._id });
    expect(nowLeaves.status).toBe(200);
  });

  it("validates message content and paginates history", async () => {
    const sender = await createAccount(user("Sender", "sender@example.test"));
    const receiver = await createAccount(user("Receiver", "receiver@example.test"));

    const direct = await api
      .post("/api/chat/accesschat")
      .set("Authorization", `Bearer ${sender.accessToken}`)
      .send({ userId: receiver._id });

    const empty = await api
      .post("/api/message/sendmessage")
      .set("Authorization", `Bearer ${sender.accessToken}`)
      .send({ chatId: direct.body._id, content: "   " });
    expect(empty.status).toBe(422);

    const tooLong = await api
      .post("/api/message/sendmessage")
      .set("Authorization", `Bearer ${sender.accessToken}`)
      .send({ chatId: direct.body._id, content: "x".repeat(2001) });
    expect(tooLong.status).toBe(422);

    for (let index = 0; index < 5; index += 1) {
      const sent = await api
        .post("/api/message/sendmessage")
        .set("Authorization", `Bearer ${sender.accessToken}`)
        .send({ chatId: direct.body._id, content: `message ${index}` });
      expect(sent.status).toBe(201);
    }

    const firstPage = await api
      .get(`/api/message/${direct.body._id}?limit=2`)
      .set("Authorization", `Bearer ${receiver.accessToken}`);
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.messages).toHaveLength(2);
    expect(firstPage.body.messages.at(-1).content).toBe("message 4");
    expect(firstPage.body.nextCursor).toBeTruthy();

    const secondPage = await api
      .get(
        `/api/message/${direct.body._id}?limit=2&before=${encodeURIComponent(
          firstPage.body.nextCursor,
        )}`,
      )
      .set("Authorization", `Bearer ${receiver.accessToken}`);
    expect(secondPage.status).toBe(200);
    expect(secondPage.body.messages.at(-1).content).toBe("message 2");
  });

  it("escapes user search input", async () => {
    const account = await createAccount(user("Searcher", "searcher@example.test"));
    await createAccount(user("Target", "target@example.test"));

    const wildcard = await api
      .get("/api/user/getuser?search=.*")
      .set("Authorization", `Bearer ${account.accessToken}`);
    expect(wildcard.status).toBe(200);
    expect(wildcard.body).toHaveLength(0);

    const found = await api
      .get("/api/user/getuser?search=Target")
      .set("Authorization", `Bearer ${account.accessToken}`);
    expect(found.status).toBe(200);
    expect(found.body).toHaveLength(1);
    expect(found.body[0].name).toBe("Target");
    expect(found.body[0].email).toBeUndefined();
  });
});

describe("socket authorization", () => {
  it("rejects handshakes without a valid access token", async () => {
    await expect(openSocket()).rejects.toThrow(/unauthorized/);
    await expect(openSocket("nonsense")).rejects.toThrow(/unauthorized/);
  });

  it("enforces chat membership and ignores forged senders", async () => {
    const alice = await createAccount(user("Socket Alice", "socket-alice@example.test"));
    const bob = await createAccount(user("Socket Bob", "socket-bob@example.test"));
    const carol = await createAccount(user("Socket Carol", "socket-carol@example.test"));

    const direct = await api
      .post("/api/chat/accesschat")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ userId: bob._id });
    expect(direct.status).toBe(200);

    const aliceSocket = await openSocket(alice.accessToken);
    const carolSocket = await openSocket(carol.accessToken);

    try {
      // A non-member cannot join the chat room.
      expect(await emitAck(carolSocket, "chat:join", { chatId: direct.body._id })).toEqual(
        expect.objectContaining({ ok: false }),
      );

      // A member can.
      expect(await emitAck(aliceSocket, "chat:join", { chatId: direct.body._id })).toEqual({
        ok: true,
      });

      // The schema is strict: a forged sender field is rejected outright.
      const forged = await emitAck(aliceSocket, "message:send", {
        chatId: direct.body._id,
        content: "spoofed",
        sender: bob._id,
      });
      expect(forged.ok).toBe(false);

      // A non-member cannot send to a chat they never joined.
      const intruder = await emitAck(carolSocket, "message:send", {
        chatId: direct.body._id,
        content: "intrusion",
      });
      expect(intruder.ok).toBe(false);

      // A valid send is attributed to the authenticated socket, never a payload.
      const sent = await emitAck(aliceSocket, "message:send", {
        chatId: direct.body._id,
        content: "hello",
      });
      expect(sent.ok).toBe(true);
      expect(sent.message.sender._id).toBe(alice._id);
    } finally {
      aliceSocket.close();
      carolSocket.close();
    }
  });
});

describe("password reset", () => {
  it("does not reveal whether an account exists", async () => {
    const existing = await createAccount(user("Enum", "enum@example.test"));

    const first = await api.post("/api/auth/forgot-password").send({ email: existing.email });
    expect(first.status).toBe(200);
    expect(first.body.message).toMatch(/if an account/i);

    // A second immediate request would hit the resend cooldown for a real
    // account; it must still look identical to the unknown-address response.
    const second = await api.post("/api/auth/forgot-password").send({ email: existing.email });
    const unknown = await api
      .post("/api/auth/forgot-password")
      .send({ email: "nobody@example.test" });
    expect(second.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(second.body).toEqual(unknown.body);
    expect(second.body.devOtp).toBeUndefined();
  });

  it("requires a verified code and invalidates existing sessions", async () => {
    const account = await createAccount(user("Reset", "reset@example.test"));

    const requestReset = await api.post("/api/auth/forgot-password").send({ email: account.email });
    expect(requestReset.status).toBe(200);
    const otp = requestReset.body.devOtp;
    expect(otp).toMatch(/^\d{6}$/);

    const resetWithoutVerify = await api
      .post("/api/auth/reset-password")
      .send({ email: account.email, otp, newPassword: "NewPassword123!" });
    expect(resetWithoutVerify.status).toBe(400);

    const verify = await api
      .post("/api/auth/reset-password/verify")
      .send({ email: account.email, otp });
    expect(verify.status).toBe(200);

    const reset = await api
      .post("/api/auth/reset-password")
      .send({ email: account.email, otp, newPassword: "NewPassword123!" });
    expect(reset.status).toBe(200);

    // The access token captured before the reset no longer works.
    const me = await api.get("/api/auth/me").set("Authorization", `Bearer ${account.accessToken}`);
    expect(me.status).toBe(401);

    const oldLogin = await api.post("/api/auth/login").send({ email: account.email, password });
    expect(oldLogin.status).toBe(401);

    const newLogin = await api
      .post("/api/auth/login")
      .send({ email: account.email, password: "NewPassword123!" });
    expect(newLogin.status).toBe(200);
  });
});
