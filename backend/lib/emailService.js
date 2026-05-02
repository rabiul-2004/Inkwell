const nodemailer = require("nodemailer");
const { google } = require("googleapis");

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);
oauth2Client.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });

const getAccessToken = async () => {
  try {
    const accessToken = await oauth2Client.getAccessToken();
    return accessToken.token;
  } catch (error) {
    console.error("Error getting access token:", error);
    throw error;
  }
};

const sendEmail = async (email, subject, html) => {
  try {
    const accessToken = await getAccessToken();

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        type: "OAuth2",
        user: process.env.GOOGLE_EMAIL_USER,
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        refreshToken: process.env.GOOGLE_REFRESH_TOKEN,
        accessToken: accessToken,
      },
    });

    const mailOptions = {
      from: `"ChatApp" <${process.env.GOOGLE_EMAIL_USER}>`,
      to: email,
      subject,
      html,
    };

    const result = await transporter.sendMail(mailOptions);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error("Error sending email:", error);
    return { success: false, error: error.message };
  }
};

const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const sendSignupOTPEmail = async (email, otp) => {
  const emailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; background-color: #1e293b; border-radius: 10px;">
      <div style="text-align: center; padding: 20px 0;">
        <h1 style="color: #6366f1; font-size: 28px; margin: 0;">ChatApp</h1>
      </div>
      <div style="background-color: #0f172a; padding: 30px; border-radius: 8px;">
        <h2 style="color: #f1f5f9; margin: 0 0 20px 0;">Verify your email address</h2>
        <p style="color: #94a3b8; font-size: 16px; line-height: 1.6;">
          Thank you for signing up! Please use the following OTP to verify your email address:
        </p>
        <div style="background: linear-gradient(135deg, #6366f1, #4f46e5); padding: 20px; border-radius: 8px; text-align: center; margin: 25px 0;">
          <span style="font-size: 32px; font-weight: bold; color: white; letter-spacing: 8px;">${otp}</span>
        </div>
        <p style="color: #94a3b8; font-size: 14px;">
          This OTP will expire in <strong style="color: #f1f5f9;">10 minutes</strong>.
        </p>
        <p style="color: #64748b; font-size: 12px; margin-top: 20px;">
          If you didn't request this, please ignore this email.
        </p>
      </div>
      <p style="color: #64748b; font-size: 12px; text-align: center; margin-top: 20px;">
        © ${new Date().getFullYear()} ChatApp. All rights reserved.
      </p>
    </div>
  `;

  return await sendEmail(email, "Verify your ChatApp account", emailHtml);
};

const sendResetPasswordOTPEmail = async (email, otp) => {
  const emailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; background-color: #1e293b; border-radius: 10px;">
      <div style="text-align: center; padding: 20px 0;">
        <h1 style="color: #6366f1; font-size: 28px; margin: 0;">ChatApp</h1>
      </div>
      <div style="background-color: #0f172a; padding: 30px; border-radius: 8px;">
        <h2 style="color: #f1f5f9; margin: 0 0 20px 0;">Reset your password</h2>
        <p style="color: #94a3b8; font-size: 16px; line-height: 1.6;">
          You requested to reset your password. Use the following OTP to proceed:
        </p>
        <div style="background: linear-gradient(135deg, #6366f1, #4f46e5); padding: 20px; border-radius: 8px; text-align: center; margin: 25px 0;">
          <span style="font-size: 32px; font-weight: bold; color: white; letter-spacing: 8px;">${otp}</span>
        </div>
        <p style="color: #94a3b8; font-size: 14px;">
          This OTP will expire in <strong style="color: #f1f5f9;">10 minutes</strong>.
        </p>
        <p style="color: #64748b; font-size: 12px; margin-top: 20px;">
          If you didn't request this, please ignore this email. Your password will remain unchanged.
        </p>
      </div>
      <p style="color: #64748b; font-size: 12px; text-align: center; margin-top: 20px;">
        © ${new Date().getFullYear()} ChatApp. All rights reserved.
      </p>
    </div>
  `;

  return await sendEmail(email, "Reset your ChatApp password", emailHtml);
};

module.exports = {
  sendEmail,
  generateOTP,
  sendSignupOTPEmail,
  sendResetPasswordOTPEmail,
};
