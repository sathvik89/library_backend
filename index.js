const dotenv = require("dotenv");
dotenv.config();
const cors = require("cors");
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
const { startOverdueSweep } = require("./jobs/overdueSweep");
const app = express();

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "https://library-space-rishihood-git-main-sathvik89s-projects.vercel.app",
      "https://library-space-rishihood.vercel.app",
    ],
    credentials: true,
  })
);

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

app.get("/", (req, res) => {
  return res.status(200).send("Backend is Running successfully");
});
app.listen(3000, () => {
  console.log("Server Started on port 3000 🔥");
  // Marks loans overdue and accrues fines: once now, then hourly.
  startOverdueSweep();
});
