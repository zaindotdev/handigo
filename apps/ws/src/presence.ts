import Redis from "ioredis";
import { randomUUID } from "node:crypto";

export class RedisPresence {
  private readonly nodeId = randomUUID();
  private readonly connections = new Map<string, string>();
  private readonly timer: ReturnType<typeof setInterval>;
  constructor(
    private readonly redis: Redis,
    private readonly ttlMs = 15000,
    private readonly prefix = "handigo:presence:",
  ) {
    this.timer = setInterval(
      () => {
        void Promise.all(
          [...this.connections].map(([id, user]) => this.touch(user, id)),
        ).catch(() => {}); // Expired heartbeats read as offline during Redis outages.
      },
      Math.max(100, Math.floor(ttlMs / 3)),
    );
    this.timer.unref();
  }
  private key(userId: string) {
    return this.prefix + userId;
  }
  private member(socketId: string) {
    return this.nodeId + "-" + socketId;
  }
  private async touch(userId: string, socketId: string) {
    await this.redis.eval(
      "local t=redis.call('TIME'); local n=t[1]*1000+math.floor(t[2]/1000); redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',n); redis.call('ZADD',KEYS[1],n+ARGV[2],ARGV[1]); redis.call('PEXPIRE',KEYS[1],ARGV[2]*2); return 1",
      1,
      this.key(userId),
      this.member(socketId),
      this.ttlMs,
    );
    if (!this.connections.has(socketId))
      await this.redis.zrem(this.key(userId), this.member(socketId));
  }
  async connect(userId: string, socketId: string) {
    this.connections.set(socketId, userId);
    await this.touch(userId, socketId);
  }
  async disconnect(socketId: string) {
    const userId = this.connections.get(socketId);
    this.connections.delete(socketId);
    if (userId) await this.redis.zrem(this.key(userId), this.member(socketId));
  }
  async isOnline(userId: string) {
    const count = await this.redis.eval(
      "local t=redis.call('TIME'); local n=t[1]*1000+math.floor(t[2]/1000); redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',n); return redis.call('ZCARD',KEYS[1])",
      1,
      this.key(userId),
    );
    return Number(count) > 0;
  }
  async close() {
    clearInterval(this.timer);
    await Promise.all(
      [...this.connections.keys()].map((id) => this.disconnect(id)),
    );
  }
  stopHeartbeat() {
    clearInterval(this.timer);
  }
}
