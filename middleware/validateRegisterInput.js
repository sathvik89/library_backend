function validateRegisterInput(req, res, next) {
  console.log("IN registerMiddleWare");
  const { username, email, password } = req.body;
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
  next();
}

module.exports = validateRegisterInput;
