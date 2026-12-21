import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import jwt from "jsonwebtoken";
import type { Server, Socket } from "socket.io";

const findUnique = mock(async () => ({
  id: "test-user",
  role: "CUSTOMER",
  status: "ACTIVE",
}));
const warn = mock(() => {});
mock.module("@handigo/db", () => ({ prisma: { user: { findUnique } } }));
mock.module("logger", () => ({ appLogger: { warn } }));

const { Connection } = await import("./index");
const originalSecret = process.env.ACCESS_TOKEN_SECRET;
const secret = "socket-auth-test-secret";

type Middleware = (socket: Socket, next: (error?: Error) => void) => Promise<void>;
let authenticate: Middleware;

beforeEach(() => {
  process.env.ACCESS_TOKEN_SECRET = secret;
  findUnique.mockReset();
  findUnique.mockResolvedValue({ id: "test-user", role: "CUSTOMER", status: "ACTIVE" });
  warn.mockClear();
  const io = {
    use: (middleware: Middleware) => {
      authenticate = middleware;
    },
    on: () => {},
  } as unknown as Server;
  new Connection(io);
});

afterAll(() => {
  if (originalSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
  else process.env.ACCESS_TOKEN_SECRET = originalSecret;
  mock.restore();
});

async function handshake(token?: string) {
  const socket = { handshake: { auth: { token } }, data: {} } as unknown as Socket;
  const next = mock((_error?: Error) => {});
  await authenticate(socket, next);
  return { socket, next };
}

describe("socket authentication", () => {
  test("fails at initialization when the signing secret is missing", () => {
    delete process.env.ACCESS_TOKEN_SECRET;
    expect(() => new Connection({} as Server)).toThrow(
      "Missing required environment variable: ACCESS_TOKEN_SECRET",
    );
  });

  test("accepts an API-signed token for an active user", async () => {
    const token = jwt.sign({ userId: "test-user" }, secret, { expiresIn: "1m" });
    const { socket, next } = await handshake(token);
    expect(next).toHaveBeenCalledWith();
    expect(socket.data.user).toEqual({ userId: "test-user", role: "CUSTOMER" });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: "test-user" },
      select: { id: true, role: true, status: true },
    });
  });

  test("rejects a missing token before accessing the database", async () => {
    const { next } = await handshake();
    expect(next.mock.calls[0]?.[0]?.message).toBe("Authentication required");
    expect(findUnique).not.toHaveBeenCalled();
  });

  test("rejects a different signing secret and logs a useful error", async () => {
    const token = jwt.sign({ userId: "test-user" }, "different-secret");
    const { next } = await handshake(token);
    expect(next.mock.calls[0]?.[0]?.message).toBe("Authentication failed");
    expect(findUnique).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith("Socket authentication failed", {
      error: { name: "JsonWebTokenError", message: "invalid signature" },
    });
  });

  test("rejects expired tokens", async () => {
    const token = jwt.sign({ userId: "test-user" }, secret, { expiresIn: -1 });
    const { next } = await handshake(token);
    expect(next.mock.calls[0]?.[0]?.message).toBe("Authentication failed");
    expect(findUnique).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith("Socket authentication failed", {
      error: { name: "TokenExpiredError", message: "jwt expired" },
    });
  });

  test("rejects an inactive account", async () => {
    findUnique.mockResolvedValue({ id: "test-user", role: "CUSTOMER", status: "SUSPENDED" });
    const { next, socket } = await handshake(jwt.sign({ userId: "test-user" }, secret));
    expect(next.mock.calls[0]?.[0]?.message).toBe("Account is not active");
    expect(socket.data.user).toBeUndefined();
  });
});
