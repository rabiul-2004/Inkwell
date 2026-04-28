const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema({
  email: { type: String, required: true },
  otp: { type: String, required: true },
  userData: {
    name: { type: String },
    email: { type: String },
    password: { type: String },
    pic: { type: String, default: "" },
  },
  purpose: { type: String, enum: ["signup", "reset-password"], default: "signup" },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

otpSchema.index({ email: 1, purpose: 1, expiresAt: 1 }, { expireAfterSeconds: 0 });

const OTP = mongoose.model("OTP", otpSchema);

module.exports = OTP;