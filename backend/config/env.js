/**
 * Validates required environment variables
 * Throws an error if any required variable is missing
 */
const validateEnv = () => {
  const requiredVars = [
    "PORT",
    "MONGO_URI",
    "SECRET_KEY",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REDIRECT_URI",
    "GOOGLE_REFRESH_TOKEN",
    "GOOGLE_EMAIL_USER",
    "FRONTEND_URL",
  ];

  const missingVars = requiredVars.filter((varName) => !process.env[varName]);

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVars.join(", ")}`
    );
  }

  console.log("✓ All required environment variables are set");
};

module.exports = { validateEnv };
