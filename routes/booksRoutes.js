const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/verifyToken");
const authorizeRole = require("../middleware/authorizeRole");
const {
  getAllBooks,
  getBookById,
  addBook,
} = require("../controllers/booksController");

router.use(verifyToken);

router.get("/", getAllBooks);
router.get("/:bookId", getBookById);
router.post("/add", authorizeRole("LIBRARIAN", "ADMIN"), addBook);

module.exports = router;
