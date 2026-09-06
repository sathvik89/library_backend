const prisma = require("../utils/dbConfig");
const { fineFor } = require("../utils/circulation");

// Fines only change when the date changes, so checking once a night is enough.
const RUN_AT_HOUR = 2; // 2 AM, when nobody is using the library
const RUN_AT_MINUTE = 0;

// Writes down which books are late and what is owed.
//
// Nothing depends on this running. Whenever anyone opens their loans, the app
// works out "late" and "late fee" from the due date on the spot, so the numbers
// people see are always right. This job only keeps the stored rows tidy, which
// makes reporting straight from the database easier later.
//
// Safe to run twice: it only writes when a value actually changed.
async function sweepOverdueLoans() {
  const now = new Date();

  const pastDue = await prisma.loans.findMany({
    where: { status: { in: ["ACTIVE", "OVERDUE"] }, dueDate: { lt: now } },
    select: { loanID: true, dueDate: true, fine: true, status: true },
  });

  let markedOverdue = 0;
  let finesUpdated = 0;

  for (const loan of pastDue) {
    const fine = fineFor(loan.dueDate, now);
    const statusChanged = loan.status !== "OVERDUE";
    const fineChanged = (loan.fine ?? 0) !== fine;
    if (!statusChanged && !fineChanged) continue;

    await prisma.loans.update({
      where: { loanID: loan.loanID },
      data: { status: "OVERDUE", fine },
    });
    if (statusChanged) markedOverdue++;
    if (fineChanged) finesUpdated++;
  }

  console.log(
    `[overdue check] ${pastDue.length} past due · ${markedOverdue} newly overdue · ${finesUpdated} fines updated`
  );
  return { checked: pastDue.length, markedOverdue, finesUpdated };
}

/** Milliseconds from now until the next 2 AM. */
function msUntilNextRun(from = new Date()) {
  const next = new Date(from);
  next.setHours(RUN_AT_HOUR, RUN_AT_MINUTE, 0, 0);
  if (next <= from) next.setDate(next.getDate() + 1); // already past 2 AM today
  return next - from;
}

// Runs once at start-up, then every night at 2 AM.
//
// This is a timer inside the server, so it only fires while the server is
// awake. That is fine: what students and librarians see is calculated live, so
// a missed night costs nothing but tidy rows.
function startOverdueSweep({ retries = 5 } = {}) {
  const runOnce = async (attemptsLeft) => {
    try {
      await sweepOverdueLoans();
    } catch (e) {
      // The hosted database sleeps when idle, so the first try may find it waking.
      if (attemptsLeft > 0) {
        setTimeout(() => runOnce(attemptsLeft - 1), 5000);
      } else {
        console.error("[overdue check] failed:", e.message);
      }
    }
  };

  // Catch up on anything missed while the server was down.
  runOnce(retries);

  const scheduleNext = () => {
    const wait = msUntilNextRun();
    const at = new Date(Date.now() + wait);
    console.log(`[overdue check] next run ${at.toLocaleString()}`);

    const timer = setTimeout(async () => {
      await runOnce(retries);
      scheduleNext(); // line up the following night
    }, wait);
    timer.unref?.();
  };

  scheduleNext();
}

module.exports = { sweepOverdueLoans, startOverdueSweep, msUntilNextRun };
