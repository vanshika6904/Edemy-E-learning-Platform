const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET?.trim();

const requireAdminApi = async (req, res, next) => {
  try {
    if (!JWT_SECRET) {
      return res.status(500).json({ message: "Server configuration error" });
    }

    const token =
      req.cookies?.adminToken ||
      req.cookies?.token ||
      (req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.slice(7).trim()
        : null);

    if (!token) {
      return res.status(401).json({ message: "Admin authentication required" });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.userId).select("-password");

    if (!user || user.role !== "admin" || !user.isActive) {
      return res.status(403).json({ message: "Admin access denied" });
    }

    req.adminUser = user;
    next();
  } catch (err) {
    if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Invalid or expired session" });
    }
    console.error("requireAdminApi error:", err);
    return res.status(500).json({ message: "Authentication error" });
  }
};

module.exports = { requireAdminApi };
