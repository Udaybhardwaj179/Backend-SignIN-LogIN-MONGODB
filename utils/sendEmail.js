const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: Number(process.env.EMAIL_PORT || 587),
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

async function sendEmail({ to, subject, html }) {
  const info = await transporter.sendMail({
    from: `"${process.env.APP_NAME}" <no-reply@${(process.env.APP_NAME||'app').toLowerCase().replace(/\s+/g,'')}.local>`,
    to, subject, html
  });
  // For Ethereal: preview URL in console
  const preview = require('nodemailer').getTestMessageUrl(info);
  if (preview) console.log('Email preview URL:', preview);
}

module.exports = { sendEmail };
