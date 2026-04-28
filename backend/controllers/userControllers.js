const User = require("../models/userModel");
const OTP = require("../models/otpModel");
const jwt = require("jsonwebtoken");
const { sendOTPEmail } = require("../lib/emailService");

const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const createUser = async (req, res) => {
  const { name, email, password, pic, resend } = req.body;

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

  if (!resend) {
    const pendingOTP = await OTP.findOne({ email });
    if (pendingOTP) {
      return res
        .status(400)
        .json({ success: false, message: "OTP already sent. Check your email or wait for expiry." });
    }
  } else {
    await OTP.deleteOne({ email });
  }

  const otp = generateOTP();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await OTP.create({
    email,
    otp,
    userData: { name, email, password, pic: pic || "" },
    expiresAt,
  });

  const emailResult = await sendOTPEmail(email, otp);

  if (!emailResult.success) {
    await OTP.deleteOne({ email });
    return res.status(500).json({
      success: false,
      message: "Failed to send verification email"
    });
  }

  return res.json({
    success: true,
    message: "Verification code sent to your email",
    email,
  });
};

const verifyOTP = async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({ success: false, message: "Email and OTP are required" });
  }

  const otpRecord = await OTP.findOne({ email: email.toLowerCase() });

  if (!otpRecord) {
    return res.status(400).json({ success: false, message: "No pending verification found" });
  }

  if (otpRecord.expiresAt < new Date()) {
    await OTP.deleteOne({ _id: otpRecord._id });
    return res.status(400).json({ success: false, message: "OTP has expired" });
  }

  if (otpRecord.otp !== otp) {
    return res.status(400).json({ success: false, message: "Invalid OTP" });
  }

  const { name, email: userEmail, password, pic } = otpRecord.userData;

  const newUser = await User.create({ name, email: userEmail, password, pic });

  await OTP.deleteOne({ _id: otpRecord._id });

  const token = jwt.sign({ id: newUser.id }, process.env.SECRET_KEY);

  return res.json({
    success: true,
    _id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    pic: newUser.pic,
    token,
  });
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

module.exports = { createUser, verifyOTP, loginUser, getAllUser, getUser };