const nodemailer = require('nodemailer');

async function createTransporter() {
  const testAccount = await nodemailer.createTestAccount();
  return nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: { user: testAccount.user, pass: testAccount.pass }
  });
}

async function sendMail({ to, subject, html }) {
  const transporter = await createTransporter();
  const info = await transporter.sendMail({
    from: '"RSYWF" <noreply@rsywf.org>',
    to, subject, html
  });
  console.log('Email sent:', info.messageId);
  console.log('Preview URL:', nodemailer.getTestMessageUrl(info));
  return info;
}

module.exports = { sendMail };
