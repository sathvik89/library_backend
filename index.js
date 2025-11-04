const dotenv = require("dotenv");
dotenv.config();
const cors = require("cors");
const express = require("express");
const authRoutes = require("./routes/authRoutes");

const app = express();
app.use(
  cors({
    origin: "http://localhost:5173", // your frontend origin
    credentials: true, // if you send credentials/cookies with requests
  })
);
app.use(express.json());
app.use("/auth", authRoutes);

app.listen(3000, () => {
  console.log("Server Started on port 3000 🔥");
});
