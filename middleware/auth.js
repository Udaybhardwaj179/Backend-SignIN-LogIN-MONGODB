const jwt = require('jsonwebtoken');

function auth(req, res, next) {
  const token = (req.cookies && req.cookies.token) || (req.headers.authorization || '').replace('Bearer ','');
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { id, email }
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

module.exports = auth;
