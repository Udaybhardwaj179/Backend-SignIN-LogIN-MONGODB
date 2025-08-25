const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { sendEmail } = require('../utils/sendEmail');
const { generateNumericOTP, addMinutes, randomToken } = require('../utils/otp');

const router = express.Router();

/** Helpers */
function signJWT(user) {
  return jwt.sign({ id: user._id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
}

// function handleValidation(req, res) {
//   const errors = validationResult(req);
//   if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
// }

function handleValidation(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      errors: errors.array().map(e => ({ field: e.path, message: e.msg }))
    });
  }
}

/** POST /auth/register */
router.post(
  '/register',
  body('email').isEmail(),
  body('password').isLength({ min: 6 }),
  async (req, res) => {
    const err = handleValidation(req, res); if (err) return;
    const { email, password, fullname } = req.body;

    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ error: 'Email already registered' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ email, passwordHash, fullname });

    // create OTP for email verification
    const code = generateNumericOTP(6);
    user.otp = { code, expiresAt: addMinutes(new Date(), 10), purpose: 'verify_email' };
    await user.save();

    await sendEmail({
      to: email,
      subject: 'Verify your email',
      html: `<p>Your verification code is:</p><h2>${code}</h2><p>It expires in 10 minutes.</p>`
    });

    res.json({ message: 'Registered. OTP sent to email for verification.' });
  }
);

/** POST /auth/login */
router.post(
  '/login',
  body('email').isEmail(),
  body('password').isString(),
  async (req, res) => {
    const err = handleValidation(req, res); if (err) return;
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    
    if (!user.isEmailVerified) {
      
      const code = generateNumericOTP(6);
      user.otp = { code, expiresAt: addMinutes(new Date(), 10), purpose: 'verify_email' };
      await user.save();
      await sendEmail({
        to: email,
        subject: 'Verify your email',
        html: `<p>Your verification code is:</p><h2>${code}</h2>`
      });
      return res.status(403).json({ error: 'Email not verified. OTP sent.' });
    }

    const token = signJWT(user);
    res.json({ token, user: { id: user._id, email: user.email, fullname: user.fullname } });
  }
);

/** POST /auth/verify-otp */
router.post(
  '/verify-otp',
  body('email').isEmail(),
  body('code').isLength({ min: 4 }),
  async (req, res) => {
    const err = handleValidation(req, res); if (err) return;
    const { email, code } = req.body;

    const user = await User.findOne({ email });
    if (!user || !user.otp) return res.status(400).json({ error: 'No OTP pending' });

    const { code: saved, expiresAt, purpose } = user.otp;
    if (new Date() > expiresAt) return res.status(400).json({ error: 'OTP expired' });
    if (saved !== code) return res.status(400).json({ error: 'Invalid OTP' });

    if (purpose === 'verify_email') user.isEmailVerified = true;
    // For 'login', you could complete login here and return JWT.
    user.otp = undefined;
    await user.save();

    const token = signJWT(user);
    res.json({ message: 'OTP verified', token });
  }
);

/** POST /auth/resend-otp */
router.post('/resend-otp', body('email').isEmail(), async (req, res) => {
  const err = handleValidation(req, res); if (err) return;
  const { email } = req.body;

  const user = await User.findOne({ email });
  if (!user) return res.status(404).json({ error: 'User not found' });

  const code = generateNumericOTP(6);
  user.otp = { code, expiresAt: addMinutes(new Date(), 10), purpose: 'verify_email' };
  await user.save();

  await sendEmail({
    to: email,
    subject: 'Your verification code',
    html: `<h2>${code}</h2>`
  });

  res.json({ message: 'OTP resent' });
});

/** POST /auth/forgot-password */
router.post('/forgot-password', body('email').isEmail(), async (req, res) => {
  const err = handleValidation(req, res); if (err) return;
  const { email } = req.body;

  const user = await User.findOne({ email });
  // Always return OK (don’t leak users)
  if (!user) return res.json({ message: 'If that email exists, reset instructions were sent.' });

  const token = randomToken(24);
  user.reset = { token, expiresAt: addMinutes(new Date(), 30) };
  await user.save();

  const link = `${process.env.CLIENT_URL}/reset-password?token=${token}&email=${encodeURIComponent(email)}`;
  await sendEmail({
    to: email,
    subject: 'Reset your password',
    html: `<p>Click to set a new password (valid 30 mins):</p><p><a href="${link}">${link}</a></p>`
  });

  res.json({ message: 'If that email exists, reset instructions were sent.' });
});


router.post(
  '/reset-password',
  body('email').isEmail(),
  body('token').isString(),
  body('password').isLength({ min: 6 }),
  async (req, res) => {
    const err = handleValidation(req, res); if (err) return;
    const { email, token, password } = req.body;

    const user = await User.findOne({ email });
    if (!user || !user.reset) return res.status(400).json({ error: 'Invalid reset request' });
    if (user.reset.token !== token || new Date() > user.reset.expiresAt) {
      return res.status(400).json({ error: 'Reset token invalid or expired' });
    }

    user.passwordHash = await bcrypt.hash(password, 10);
    user.reset = undefined;
    await user.save();

    res.json({ message: 'Password updated. You can sign in now.' });
  }
);


router.get('/oauth/google', (req, res) => {
  res.status(501).json({ error: 'Google OAuth not wired yet. Use password flow for now.' });
});
router.get('/oauth/linkedin', (req, res) => {
  res.status(501).json({ error: 'LinkedIn OAuth not wired yet. Use password flow for now.' });
});

module.exports = router;
