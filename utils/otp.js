const crypto = require('crypto');

function generateNumericOTP(length = 6) {
  // 6-digit numeric like the UI
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;
  return String(Math.floor(min + Math.random() * (max - min)));
}

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60000);
}

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

module.exports = { generateNumericOTP, addMinutes, randomToken };
