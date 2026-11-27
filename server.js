/**
 * Защищенный Backend Сервер (Node.js + Express)
 * Релизует безопасную авторизацию Argon2id с точным кодом HTTP 401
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
  message: { success: false, message: 'Слишком много неудачных попыток входа. Попробуйте через 15 минут.' }
});

const ADMIN_PHONE = '+7 (900) 000-00-00';
const ADMIN_PASSWORD_HASH = '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHQ$Wq8Z7lX4h1...'; 

app.post('/api/login', loginLimiter, async (req, res) => {
  const { phone, password } = req.body;

  if (!phone || !password) {
    return res.status(401).json({ success: false, message: 'Неверный логин или пароль' });
  }

  const cleanPhone = phone.trim();
  if (cleanPhone !== ADMIN_PHONE && cleanPhone.replace(/\D/g, '') !== '79000000000') {
    return res.status(401).json({ success: false, message: 'Неверный логин или пароль' });
  }

  try {
    const match = await argon2.verify(ADMIN_PASSWORD_HASH, password);
    if (match) {
      res.cookie('session_token', 'secure_random_token_val', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 24 * 60 * 60 * 1000
      });
      return res.json({ success: true, message: 'Успешная авторизация' });
    } else {
      return res.status(401).json({ success: false, message: 'Неверный логин или пароль' });
    }
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Внутренняя ошибка сервера' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Сервер авторизации СОШ №60 запущен на порту ${PORT}`);
});
