const mongoose = require('mongoose');

const OTPSchema = new mongoose.Schema({
  code: String,
  expiresAt: Date,
  purpose: { type: String, enum: ['verify_email', 'login', 'reset'] }
}, { _id: false });

const ResetSchema = new mongoose.Schema({
  token: String,
  expiresAt: Date
}, { _id: false });

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
  fullname: { type: String, default: '' },
  isEmailVerified: { type: Boolean, default: false },
  otp: OTPSchema,
  reset: ResetSchema,
  provider: { type: String, enum: ['password','google','linkedin'], default: 'password' }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);
