const express = require("express");
const { z } = require("zod");
const { validate, email, password } = require("../middlewares/validate");
const { authLimiter, otpLimiter } = require("../middlewares/rateLimit");
const { requireAuth } = require("../middlewares/auth");
const controller = require("../controllers/authController");

const router = express.Router();

const resend = z
  .union([z.boolean(), z.enum(["true", "false"]).transform((value) => value === "true")])
  .optional();

const signupSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(60),
    email,
    password,
    pic: z.union([z.literal(""), z.string().url().max(2048)]).optional(),
    resend,
  })
  .strict();

const verifySignupSchema = z
  .object({
    email,
    otp: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  })
  .strict();

const loginSchema = z
  .object({
    email,
    password: z.string().min(1).max(128),
  })
  .strict();

const forgotSchema = z.object({ email, resend }).strict();

const resetVerifySchema = z
  .object({
    email,
    otp: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  })
  .strict();

const resetSchema = z
  .object({
    email,
    otp: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
    newPassword: password,
  })
  .strict();

router.post("/signup", otpLimiter, validate({ body: signupSchema }), controller.requestSignup);
router.post(
  "/signup/verify",
  authLimiter,
  validate({ body: verifySignupSchema }),
  controller.confirmSignup,
);
router.post("/login", authLimiter, validate({ body: loginSchema }), controller.login);
router.post("/refresh", controller.refresh);
router.post("/logout", controller.logout);
router.post("/logout-all", requireAuth, controller.logoutAll);
router.get("/me", requireAuth, controller.me);
router.post(
  "/forgot-password",
  otpLimiter,
  validate({ body: forgotSchema }),
  controller.forgotPassword,
);
router.post(
  "/reset-password/verify",
  authLimiter,
  validate({ body: resetVerifySchema }),
  controller.confirmResetOtp,
);
router.post(
  "/reset-password",
  authLimiter,
  validate({ body: resetSchema }),
  controller.performReset,
);

module.exports = router;
