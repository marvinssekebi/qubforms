import type { Server as SocketServer } from "socket.io";
import type { ResponseRowDto } from "@qub/shared";

/**
 * Thin holder for the Socket.IO server so services can emit live Results
 * updates without importing `index.ts` (which would re-run `listen`). The HTTP
 * entrypoint registers the instance once at boot.
 */
let io: SocketServer | null = null;

export function setIo(server: SocketServer): void {
  io = server;
}

/** Room name a Results page joins for a form (spec §7). */
export function resultsRoom(formId: string): string {
  return `form:${formId}:results`;
}

/** Broadcast a newly completed response to everyone viewing the form's Results. */
export function emitResponseNew(formId: string, row: ResponseRowDto): void {
  io?.to(resultsRoom(formId)).emit("response:new", row);
}
