import { createServer } from "node:http";
import { Server as SocketServer } from "socket.io";
import { env } from "./env";
import { logger } from "./lib/logger";
import { createApp } from "./app";
import { resultsRoom, setIo } from "./lib/realtime";
import { startScheduler } from "./services/scheduler";

const app = createApp();
const httpServer = createServer(app);

// Socket.IO powers live Results: a Results page joins `form:{id}:results` and
// receives `response:new` on each completed submission. CORS-locked like REST.
const io = new SocketServer(httpServer, {
  cors: { origin: env.WEB_ORIGIN, credentials: true },
});
io.on("connection", (socket) => {
  socket.on("results:join", (formId: string) => {
    if (typeof formId === "string") socket.join(resultsRoom(formId));
  });
  socket.on("results:leave", (formId: string) => {
    if (typeof formId === "string") socket.leave(resultsRoom(formId));
  });
});
setIo(io);

export { io };

httpServer.listen(env.PORT, () => {
  logger.info(`🚀 Qub-Forms API listening on http://localhost:${env.PORT}`);
  startScheduler();
});
