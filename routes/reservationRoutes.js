const express = require("express");
const reservationRoutes = express.Router();
const verifyToken = require("../middleware/verifyToken");
const {reserveBook} = require("../controllers/reservationController");

reservationRoutes.post("/:bookId", verifyToken, reserveBook);

module.exports = {reservationRoutes};
