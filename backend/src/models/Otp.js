const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    purpose: {
      type: String,
      enum: ["signup", "reset-password"],
      default: "signup",
      required: true,
    },
    /** HMAC of the 6-digit code. The code itself is never stored. */
    codeHash: { type: String, required: true },
    /** Signup data. The password is already bcrypt-hashed before it gets here. */
    pendingUser: {
      name: { type: String, maxlength: 60 },
      email: { type: String, maxlength: 254 },
      pic: { type: String, maxlength: 2048 },
      passwordHash: { type: String },
    },
    attempts: { type: Number, default: 0 },
    lastSentAt: { type: Date, default: Date.now },
    verifiedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

otpSchema.index({ email: 1, purpose: 1 });
// MongoDB requires a single-field index for TTL. The previous compound TTL was
// invalid and silently never built.
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const Otp = mongoose.model("Otp", otpSchema);

module.exports = Otp;
