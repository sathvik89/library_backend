// The library's borrowing rules. Change a number here and the whole app follows.

const LOAN_DAYS = 14; // how long a book can be kept
const RENEW_DAYS = 7; // how much longer a renewal gives
const FINE_PER_DAY = 2; // rupees charged for each late day
const MAX_BOOKS_AT_ONCE = 3; // how many books one person may hold

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

// Compared date to date, so a book brought back the morning after it was due
// counts as one day late, not a fraction of one.
function daysLate(dueDate, now = new Date()) {
  const days = Math.floor((startOfDay(now) - startOfDay(dueDate)) / 86400000);
  return Math.max(0, days);
}

function fineFor(dueDate, now = new Date()) {
  return daysLate(dueDate, now) * FINE_PER_DAY;
}

// Whether a book is late, and how much is owed, both follow from its due date.
// So we work them out as the loan is read rather than trusting what was last
// written to the database. A loan is correct the moment anyone looks at it,
// even if the nightly check never ran.
//
// Returned loans keep their stored fine: that is what was actually charged.
function withLiveStatus(loan, now = new Date()) {
  if (!loan || loan.status === "RETURNED") return loan;

  const fine = fineFor(loan.dueDate, now);
  return { ...loan, fine, status: fine > 0 ? "OVERDUE" : "ACTIVE" };
}

// "How many copies can someone borrow right now" is never stored as a guess.
// It is counted from what is actually on the shelf, minus the copies already
// promised to people who reserved them. Called after every issue, return,
// reservation and cancellation, so the number can never drift.
async function recomputeAvailability(tx, catalogId) {
  const [copiesByStatus, reserved] = await Promise.all([
    tx.bookCopies.groupBy({
      by: ["status"],
      where: { catalogId },
      _count: { _all: true },
    }),
    tx.reservations.count({ where: { bookID: catalogId, isActive: true } }),
  ]);

  const totalCopies = copiesByStatus.reduce((sum, row) => sum + row._count._all, 0);
  const onShelf = copiesByStatus.find((row) => row.status === "AVAILABLE")?._count._all ?? 0;
  const availableCopies = Math.max(0, onShelf - reserved);

  await tx.bookCatalog.update({
    where: { id: catalogId },
    data: { totalCopies, availableCopies },
  });

  return { totalCopies, availableCopies, onShelf, reserved };
}

module.exports = {
  LOAN_DAYS,
  RENEW_DAYS,
  FINE_PER_DAY,
  MAX_BOOKS_AT_ONCE,
  addDays,
  daysLate,
  fineFor,
  withLiveStatus,
  recomputeAvailability,
};
