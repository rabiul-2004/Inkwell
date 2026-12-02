const { config } = require("../config/env");
const logger = require("./logger");

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

/**
 * Sends a transactional email through Brevo's HTTP API.
 *
 * We deliberately use `fetch` rather than an SMTP transport: Render's free
 * tier blocks outbound SMTP ports, and the HTTP API is simpler to reason about.
 */
const sendEmail = async ({ to, subject, html }) => {
  if (!config.emailEnabled) {
    if (!config.isProduction) {
      logger.warn({ to, subject }, "Email is not configured; message was not sent");
    }
    return { success: false, skipped: true };
  }

  try {
    const response = await fetch(BREVO_ENDPOINT, {
      method: "POST",
      headers: {
        "api-key": config.brevo.apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: config.brevo.fromName,
          email: config.brevo.fromEmail,
        },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      logger.error({ status: response.status, body }, "Brevo rejected an email");
      return { success: false, status: response.status };
    }

    return { success: true };
  } catch (error) {
    logger.error({ err: error }, "Failed to reach Brevo");
    return { success: false };
  }
};

const layout = (heading, bodyHtml) => `
  <div style="font-family: -apple-system, Segoe UI, Roboto, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #0f172a; border-radius: 16px;">
    <div style="text-align: center; padding: 12px 0 20px;">
      <h1 style="color: #818cf8; font-size: 26px; margin: 0; letter-spacing: -0.5px;">Inkwell</h1>
    </div>
    <div style="background: #1e293b; padding: 28px; border-radius: 12px;">
      <h2 style="color: #f1f5f9; margin: 0 0 16px; font-size: 20px;">${heading}</h2>
      ${bodyHtml}
    </div>
    <p style="color: #64748b; font-size: 12px; text-align: center; margin-top: 20px;">
      &copy; ${new Date().getFullYear()} Inkwell. You received this because someone used this address to sign up or reset a password.
    </p>
  </div>
`;

const otpBlock = (otp) => `
  <div style="background: linear-gradient(135deg, #6366f1, #4f46e5); padding: 18px; border-radius: 10px; text-align: center; margin: 22px 0;">
    <span style="font-size: 32px; font-weight: 700; color: #ffffff; letter-spacing: 10px;">${otp}</span>
  </div>
  <p style="color: #94a3b8; font-size: 14px;">This code expires in ${config.auth.otpTtlMinutes} minutes.</p>
`;

const sendSignupOtpEmail = (email, otp) =>
  sendEmail({
    to: email,
    subject: "Verify your Inkwell account",
    html: layout(
      "Verify your email",
      `<p style="color:#94a3b8;font-size:15px;line-height:1.6;">Use this code to finish creating your account:</p>${otpBlock(otp)}<p style="color:#64748b;font-size:12px;">If you did not request this, you can ignore this email.</p>`,
    ),
  });

const sendResetOtpEmail = (email, otp) =>
  sendEmail({
    to: email,
    subject: "Reset your Inkwell password",
    html: layout(
      "Reset your password",
      `<p style="color:#94a3b8;font-size:15px;line-height:1.6;">Use this code to choose a new password:</p>${otpBlock(otp)}<p style="color:#64748b;font-size:12px;">If you did not request this, your password will stay unchanged.</p>`,
    ),
  });

module.exports = { sendEmail, sendSignupOtpEmail, sendResetOtpEmail };
