const express = require("express");
const verifyToken = require("../middleware/verifyToken");
const authorizeRole = require("../middleware/authorizeRole");
const {
  getSeatMap,
  getMyBooking,
  bookSeat,
  releaseSeat,
  getArrivals,
  markArrived,
  markNoShow,
} = require("../controllers/seatsController");

const router = express.Router();
router.use(verifyToken);

const atTheDesk = authorizeRole("LIBRARIAN", "ADMIN");

router.get("/", getSeatMap);
router.get("/mine", getMyBooking);
router.get("/arrivals", atTheDesk, getArrivals);
router.post("/:seatId/book", bookSeat);
router.post("/bookings/:bookingId/arrived", atTheDesk, markArrived);
router.post("/bookings/:bookingId/no-show", atTheDesk, markNoShow);
router.delete("/bookings/:bookingId", releaseSeat);

module.exports = router;
