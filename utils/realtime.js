const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

// Sockets only carry news. Every real change still goes through the REST API,
// so if a socket drops nothing is lost, the page just finds out a bit later.

let io = null;

function startRealtime(server, origins) {
  io = new Server(server, { cors: { origin: origins, credentials: true } });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Token required."));
    try {
      socket.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch {
      next(new Error("Invalid or expired token."));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.user.userID}`);
    if (socket.user.role === "LIBRARIAN" || socket.user.role === "ADMIN") {
      socket.join("desk");
    }
  });

  return io;
}

function tellTheDesk(event, payload) {
  if (io) io.to("desk").emit(event, payload);
}

function tellUser(userID, event, payload) {
  if (io) io.to(`user:${userID}`).emit(event, payload);
}

module.exports = { startRealtime, tellTheDesk, tellUser };
