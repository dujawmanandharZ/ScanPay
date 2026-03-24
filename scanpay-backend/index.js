const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// 1. Connect to PostgreSQL using your .env file
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_DATABASE,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// 2. Test the connection
pool.query('SELECT NOW()', (err, res) => {
  if (err) console.error('Connection Error:', err);
  else console.log('PostgreSQL Connected at:', res.rows[0].now);
});

// 3. API Route: Get Product by Barcode (For Flutter Scanning)
app.get('/product/:barcode', async (req, res) => {
  const { barcode } = req.params;
  try {
    const result = await pool.query('SELECT * FROM product WHERE barcode = $1', [barcode]);
    if (result.rows.length > 0) {
      res.json(result.rows[0]);
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Start the Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`ScanPay Server running on http://localhost:${PORT}`);
});

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Register Route
app.post('/register', async (req, res) => {
  const { username, password } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO users (username, password) VALUES ($1, $2) RETURNING user_id, username',
      [username, hashedPassword]
    );
    res.json({ message: "User registered!", user: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: "Username might already exist" });
  }
});

// Login Route
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    if (result.rows.length > 0) {
      const user = result.rows[0];
      const isValid = await bcrypt.compare(password, user.password);
      if (isValid) {
        // Create a "Key" (Token) that lasts 1 day
        const token = jwt.sign({ id: user.user_id }, 'YOUR_SECRET_KEY', { expiresIn: '1d' });
        res.json({ message: "Login successful", token, username: user.username });
      } else {
        res.status(401).json({ error: "Invalid password" });
      }
    } else {
      res.status(404).json({ error: "User not found" });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});