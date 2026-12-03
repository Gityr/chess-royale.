
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { Chess } = require("chess.js");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const rooms = {};

io.on("connection", socket => {
  socket.on("createRoom", () => {
    const room = Math.random().toString(36).slice(2, 8).toUpperCase();
    rooms[room] = {
      game: new Chess(),
      players: [socket.id]
    };
    socket.join(room);
    socket.emit("roomCreated", room);
  });

  socket.on("joinRoom", room => {
    const r = rooms[room];
    if (!r || r.players.length >= 2) {
      socket.emit("errorMessage", "Комната недоступна");
      return;
    }
    r.players.push(socket.id);
    socket.join(room);
    io.to(room).emit("gameStart");
    io.to(room).emit("update", r.game.fen());
  });

  socket.on("move", ({ room, from, to }) => {
    const r = rooms[room];
    if (!r || r.players.length !== 2) return;

    try {
      const move = r.game.move({ from, to, promotion: "q" });
      if (!move) return;
      io.to(room).emit("update", r.game.fen());
      io.to(room).emit("status", {
        turn: r.game.turn(),
        over: r.game.isGameOver(),
        winner: r.game.isCheckmate()
          ? (r.game.turn() === "w" ? "Чёрные" : "Белые")
          : null
      });
    } catch (e) {}
  });

  socket.on("disconnect", () => {
    for (const room in rooms) {
      const r = rooms[room];
      if (r.players.includes(socket.id)) {
        io.to(room).emit("opponentLeft");
        delete rooms[room];
      }
    }
  });
});

server.listen(process.env.PORT || 3000);
