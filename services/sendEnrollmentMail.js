const transporter = require("../config/mailConfig");

function escapeHtml(text) {
  if (text == null || text === "") return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildEnrollmentHtml(userName, courseName, instructor) {
  const safeName = escapeHtml(userName);
  const safeCourse = escapeHtml(courseName);
  const safeInstructor = escapeHtml("Edemy");

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Enrollment confirmed</title>
</head>
<body style="margin:0;padding:0;background-color:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f9fafb;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 1px 3px rgba(0,0,0,0.06);">
          <tr>
            <td style="background:linear-gradient(90deg,#eff6ff 0%,#ffffff 100%);padding:24px 28px;border-bottom:1px solid #e5e7eb;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <span style="display:inline-block;width:36px;height:36px;background:#2563eb;border-radius:8px;line-height:36px;text-align:center;color:#ffffff;font-size:18px;font-weight:bold;">E</span>
                    <span style="margin-left:10px;font-size:20px;font-weight:700;color:#2563eb;vertical-align:middle;">Edemy</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 8px;font-size:16px;color:#374151;line-height:1.5;">Hi ${safeName},</p>
              <p style="margin:0 0 20px;font-size:16px;color:#374151;line-height:1.6;">
                You have successfully enrolled in your course. You can start learning whenever you are ready.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eff6ff;border-radius:10px;border:1px solid #bfdbfe;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 6px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;color:#1d4ed8;">Your course</p>
                    <p style="margin:0;font-size:18px;font-weight:700;color:#1e3a8a;line-height:1.35;">${safeCourse}</p>
                    <p style="margin:10px 0 0;font-size:14px;color:#374151;">Instructor: <strong style="color:#111827;">Edemy</strong></p>
                  </td>
                </tr>
              </table>
              <p style="margin:22px 0 0;font-size:15px;color:#4b5563;line-height:1.6;">
                Thanks for learning with us. If you have questions, reply to this email or visit your course dashboard in the app.
              </p>
              <p style="margin:24px 0 0;font-size:15px;color:#374151;line-height:1.5;">
                Happy learning,<br>
                <strong style="color:#2563eb;">The Edemy Team</strong>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 24px;border-top:1px solid #e5e7eb;background:#f9fafb;">
              <p style="margin:0;font-size:12px;color:#6b7280;line-height:1.5;text-align:center;">
                This message was sent because you enrolled in a course on Edemy.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const sendEnrollmentMail = async (userEmail, courseName, userName) => {
  if (!process.env.EMAIL_USER) {
    console.warn("Enrollment mail skipped: EMAIL_USER is not set");
    return;
  }

  const displayName =
    userName && String(userName).trim() ? String(userName).trim() : "there";

  try {
    await transporter.sendMail({
      from: `"Edemy" <${process.env.EMAIL_USER}>`,
      to: userEmail,
      subject: `You're enrolled: ${courseName}`,
      html: buildEnrollmentHtml(displayName, courseName),
    });
    console.log("Enrollment mail sent to", userEmail);
  } catch (error) {
    console.error("Enrollment mail error:", error.message || error);
  }
};

module.exports = sendEnrollmentMail;
