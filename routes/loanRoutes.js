const express = require("express");
const verifyToken = require("../middleware/verifyToken");
const authorizeRole = require("../middleware/authorizeRole");
const {
  issueLoan,
  returnLoan,
  renewLoan,
  getMyLoans,
  getAllLoans,
} = require("../controllers/loansController");

const router = express.Router();
router.use(verifyToken);

// A member's own borrowing.
router.get("/me", getMyLoans);

// Desk operations.
router.get("/", authorizeRole("LIBRARIAN", "ADMIN"), getAllLoans);
router.post("/issue", authorizeRole("LIBRARIAN", "ADMIN"), issueLoan);
router.post("/:loanId/return", authorizeRole("LIBRARIAN", "ADMIN"), returnLoan);

// Owner or staff; the controller checks which.
router.post("/:loanId/renew", renewLoan);

module.exports = router;
