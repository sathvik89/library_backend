function validateRegisterInput(req, res, next) {
  const { username, email, password, rollNo, role } = req.body;

  if (!username || !email || !password) {
    return res
      .status(400)
      .json({ message: "All required fields must be filled." });
  }
  if (username.length < 6) {
    return res.status(400).json({
      message: "Username must be at least 6 chars ",
    });
  }
  if (password.length < 8) {
    return res.status(400).json({
      message: "password must be at least 8 chars.",
    });
  }

  //email check
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ message: "Invalid email format." });
  }

  // Students book seats with this, so it cannot be skipped.
  const isStudent = !role || role === "STUDENT";
  if (isStudent && !/^\d{4,15}$/.test(String(rollNo || "").trim())) {
    return res
      .status(400)
      .json({ message: "Enrolment number is required and must be digits only." });
  }

  next();
}

module.exports = validateRegisterInput;
