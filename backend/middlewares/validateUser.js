const User = require("../models/userModel");
const jwt = require("jsonwebtoken");

const validateUser = async (req, res, next) => {
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      let token = req.headers.authorization.split(" ")[1];
      const decoded = jwt.verify(token, process.env.SECRET_KEY);

      const user = await User.findById(decoded.id).select("-password");
      if (user) {
        req.user = user;
        next();
      } else {
        return res
          .status(401)
          .json({ success: false, message: "Invalid User" });
      }
    } catch (error) {
      console.error(error);
      return res
        .status(501)
        .json({ success: false, message: "Internal Server Error" });
    }
  } else {
    return res.status(401).json({ success: false, message: "Empty Token" });
  }
};

module.exports = validateUser;
