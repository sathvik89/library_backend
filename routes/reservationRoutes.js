const express = require("express");
const reservationRoutes = express.Router();
const verifyToken = require("../middleware/verifyToken");
const authorizeRole = require("../middleware/authorizeRole");
const {
  reserveBook,
  getReservations,
  cancelReservation,
} = require("../controllers/reservationController");

reservationRoutes.use(verifyToken);

// Holds queue for the desk.
reservationRoutes.get("/", authorizeRole("LIBRARIAN", "ADMIN"), getReservations);

// Place a hold on a title.
reservationRoutes.post("/:bookId", reserveBook);

// Holder or staff; the controller checks which.
reservationRoutes.delete("/:reservationId", cancelReservation);

module.exports = { reservationRoutes };
