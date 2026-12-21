import Redis from "ioredis";
import type { HandigoEvents } from "./event-types";

export class EventBus {
  private readonly publisher: Redis;
  private readonly subscriber: Redis;
  private readonly handlers = new Map<
    keyof HandigoEvents,
    Set<(payload: HandigoEvents[keyof HandigoEvents]) => Promise<void> | void>
  >();

  constructor(redisUrl: string) {
    this.publisher = new Redis(redisUrl);
    this.subscriber = new Redis(redisUrl);
    this.subscriber.on("message", this.handleMessage);
  }

  private readonly handleMessage = (channel: string, message: string): void => {
    const handlers = this.handlers.get(channel as keyof HandigoEvents);
    if (!handlers?.size) return;

    let payload: HandigoEvents[keyof HandigoEvents];
    try {
      payload = JSON.parse(message) as HandigoEvents[keyof HandigoEvents];
    } catch (error) {
      console.error(`Error parsing event "${channel}"`, error);
      return;
    }

    handlers.forEach((handler) => {
      void Promise.resolve(handler(payload)).catch((error) => {
        console.error(`Error handling event "${channel}"`, error);
      });
    });
  };

  async publish<K extends keyof HandigoEvents>(
    event: K,
    payload: HandigoEvents[K],
  ): Promise<void> {
    await this.publisher.publish(
      event,
      JSON.stringify(payload),
    );
  }

  async subscribe<K extends keyof HandigoEvents>(
    event: K,
    handler: (payload: HandigoEvents[K]) => Promise<void> | void,
  ): Promise<void> {
    const existingHandlers = this.handlers.get(event);
    const erasedHandler = handler as (
      payload: HandigoEvents[keyof HandigoEvents],
    ) => Promise<void> | void;
    if (existingHandlers) {
      existingHandlers.add(erasedHandler);
      return;
    }

    this.handlers.set(event, new Set([erasedHandler]));
    try {
      await this.subscriber.subscribe(event);
    } catch (error) {
      this.handlers.delete(event);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    this.subscriber.off("message", this.handleMessage);
    this.handlers.clear();
    await Promise.all([
      this.publisher.quit(),
      this.subscriber.quit(),
    ]);
  }
}
