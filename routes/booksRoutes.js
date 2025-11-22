const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/verifyToken");
const authorizeRole = require("../middleware/authorizeRole");
const { getAllBooks, getBookById } = require("../controllers/booksController");

router.use(verifyToken);

router.get("/", getAllBooks);
router.get("/:bookId", getBookById);

module.exports = router;
