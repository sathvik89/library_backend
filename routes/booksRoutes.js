const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/verifyToken");
const authorizeRole = require("../middleware/authorizeRole");
const {
  getAllBooks,
  updateBook,
  getBookById,
  addBook,
  deleteBook,
} = require("../controllers/booksController");

router.use(verifyToken);

router.get("/", getAllBooks);
router.get("/:bookId", getBookById);
router.post("/add", authorizeRole("LIBRARIAN", "ADMIN"), addBook);
router.patch("/update/:bookId", authorizeRole("LIBRARIAN", "ADMIN"), updateBook);
router.delete("/delete/:bookId", authorizeRole("LIBRARIAN", "ADMIN"), deleteBook);

module.exports = router;
