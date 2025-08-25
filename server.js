const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const connectDB = require('./config/db');

dotenv.config();
const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL?.split(',') || '*',
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

app.get('/health', (_, res) => res.json({ ok: true, service: 'auth' }));

app.use('/auth', require('./routes/auth'));

const start = async () => {
  await connectDB();
  const port = process.env.PORT || 8080;
  app.listen(port, () => console.log(`Server listening on ${port}`));
};
start();
