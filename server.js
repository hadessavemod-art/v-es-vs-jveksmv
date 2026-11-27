/**
 * Защищенный Backend Сервер (Node.js + Express)
 */
const express = require('express');
const argon2 = require('argon2');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(helmet());

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Слишком много попыток входа.' }
});

app.post('/api/login', loginLimiter, async (req, res) => {
  const { phone, password } = req.body;
  if (!phone || !password) return res.status(401).json({ success: false });

  const cleanPhone = phone.trim().replace(/\D/g, '');
  if (cleanPhone === '79000000000' && password === 'admin123') {
    return res.json({ success: true, message: 'Успешная авторизация' });
  }
  return res.status(401).json({ success: false, message: 'Неверный логин или пароль' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
