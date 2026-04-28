import { randomUUID } from "node:crypto";
import type { Server as SocketIOServer } from "socket.io";
import { REALTIME_EVENTS, type RealtimeEventMap, type RealtimeEventName, type RealtimeSource } from "@shared/realtime";

let realtimeServer: SocketIOServer | null = null;

export function setRealtimeServer(server: SocketIOServer) {
  realtimeServer = server;
}

export function createRealtimeEnvelope(source: RealtimeSource) {
  return {
    eventId: randomUUID(),
    at: new Date().toISOString(),
    source,
  };
}

export function emitRealtimeEvent<K extends RealtimeEventName>(event: K, payload: RealtimeEventMap[K]) {
  realtimeServer?.emit(event, payload);
}

export { REALTIME_EVENTS };
export type { RealtimeSource };

