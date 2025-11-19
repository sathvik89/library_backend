const jwt = require("jsonwebtoken");

function verifyToken(req, res, next) {
  try {
    const header = req.headers.authorization || req.headers.Authorization;
    if (!header) {
      return res
        .status(401)
        .json({ message: "Authorization header required." });
    }

    const token = header.startsWith("Bearer ") ? header.split(" ")[1] : header;

    if (!token) {
      return res
        .status(401)
        .json({ message: "Token missing in Authorization header." });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = decoded;

    next();
  } catch (error) {
    console.log(error);
    return res.status(401).json({ message: "Invalid or expired token." });
  }
}

module.exports = verifyToken;
