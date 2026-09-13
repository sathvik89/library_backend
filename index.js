const dotenv = require("dotenv");
dotenv.config();
const cors = require("cors");
const http = require("http");
const express = require("express");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const librarianRoutes = require("./routes/librarianRoutes");
const studentRoutes = require("./routes/studentRoutes");
const booksRoutes = require("./routes/booksRoutes");
const userRoutes = require("./routes/userRoutes");
const { reservationRoutes } = require("./routes/reservationRoutes");
const loanRoutes = require("./routes/loanRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const seatRoutes = require("./routes/seatRoutes");
const { startOverdueSweep } = require("./jobs/overdueSweep");
const { startRealtime } = require("./utils/realtime");
const app = express();

const allowedOrigins = [
  "http://localhost:5173",
  "https://library-space-rishihood-git-main-sathvik89s-projects.vercel.app",
  "https://library-space-rishihood.vercel.app",
];

app.use(cors({ origin: allowedOrigins, credentials: true }));

app.use(express.json());
app.use("/auth", authRoutes);
// app.use("/admin", adminRoutes);
// app.use("/librarian", librarianRoutes);
// app.use("/student", studentRoutes);
app.use("/books", booksRoutes);
app.use("/users", userRoutes);
app.use("/reservations", reservationRoutes);
app.use("/loans", loanRoutes);
app.use("/notifications", notificationRoutes);
app.use("/seats", seatRoutes);

app.get("/", (req, res) => {
  return res.status(200).send("Backend is Running successfully");
});
const server = http.createServer(app);
startRealtime(server, allowedOrigins);

server.listen(3000, () => {
  console.log("Server Started on port 3000 🔥");
  startOverdueSweep();
});
