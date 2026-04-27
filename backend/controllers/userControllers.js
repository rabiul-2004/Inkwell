const User = require("../models/userModel");
const jwt = require("jsonwebtoken");

const createUser = async (req, res) => {
  const { name, email, password, pic } = req.body;

  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ success: false, message: "All fields are required" });
  }

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    return res
      .status(400)
      .json({ success: false, message: "User already exists" });
  }

  const newUser = await User.create({ name, email, password, pic });

  if (newUser) {
    const token = jwt.sign({ id: newUser.id }, process.env.SECRET_KEY);
    return res.json({
      success: true,
      _id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      pic: newUser.pic,
      token,
    });
  }

  return res
    .status(500)
    .json({ success: false, message: "Failed to create user" });
};

const loginUser = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res
      .status(400)
      .json({ success: false, message: "All fields are required" });
  }

  const existingUser = await User.findOne({ email });

  if (!existingUser) {
    return res.status(404).json({ success: false, message: "No user exists" });
  }

  if (await existingUser.comparePassword(password)) {
    const token = jwt.sign({ id: existingUser.id }, process.env.SECRET_KEY);
    return res.json({
      success: true,
      _id: existingUser._id,
      name: existingUser.name,
      email: existingUser.email,
      pic: existingUser.pic,
      token,
    });
  }

  return res.status(401).json({ success: false, message: "Invalid Password" });
};

const getAllUser = async (req, res) => {
  const allUsers = await User.find().select("-password");
  return res.json(allUsers);
};

const getUser = async (req, res) => {
  const keyword = req.query.search
    ? {
        $or: [
          { name: { $regex: req.query.search, $options: "i" } },
          { email: { $regex: req.query.search, $options: "i" } },
        ],
      }
    : {};

  const users = await User.find(keyword)
    .find({ _id: { $ne: req.user._id } })
    .select("-password");
  return res.json(users);
};

module.exports = { createUser, loginUser, getAllUser, getUser };
