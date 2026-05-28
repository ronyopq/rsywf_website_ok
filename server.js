require('express-async-errors');
const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const mainRouter = require('./routes/main');
const apiRouter = require('./routes/api');
const adminRouter = require('./routes/admin');
const db = require('./data/db');
const store = require('./data/store');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'rsywf-secret-key-2026',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// Method override for forms using _method field
app.use((req, res, next) => {
  if (req.body && req.body._method) {
    req.method = req.body._method.toUpperCase();
    delete req.body._method;
  }
  next();
});

// Make user available to all views
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

// CORS হেডার — মোবাইল অ্যাপ অ্যাক্সেসের জন্য
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// Ensure upload subdirectories exist on startup
const uploadDirs = ['members','projects','gallery','blogs','news','notices','publications','donors','speech','testimonials','sliders','volunteers','logo'];
const baseUploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(baseUploadDir)) fs.mkdirSync(baseUploadDir, { recursive: true });
uploadDirs.forEach(d => {
  const dir = path.join(baseUploadDir, d);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

app.use('/', mainRouter);
app.use('/api', apiRouter);
app.use('/admin', adminRouter);

// Log errors to file for production debugging
const errorLogFile = path.join(__dirname, 'data', 'error.log');
function logError(err, req) {
  const ts = new Date().toISOString();
  const msg = `[${ts}] ${req.method} ${req.originalUrl}\n${err.stack || err.message || err}\n`;
  fs.appendFile(errorLogFile, msg, () => {});
  console.error(msg.trim());
}

// Global error handler
app.use((err, req, res, next) => {
  logError(err, req);
  if (req.path.startsWith('/admin')) {
    return res.status(500).send(`
      <html><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f9fafb">
      <div style="text-align:center;max-width:500px;padding:2rem">
        <h1 style="color:#dc2626;font-size:1.5rem;margin-bottom:1rem">❌ Internal Server Error</h1>
        <p style="color:#6b7280;margin-bottom:1.5rem">সার্ভারে একটি সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।</p>
        <pre style="background:#1f2937;color:#e5e7eb;padding:1rem;border-radius:0.75rem;text-align:left;font-size:0.75rem;overflow-x:auto;max-height:300px">${err.message || ''}</pre>
        <a href="/admin" style="display:inline-block;margin-top:1.5rem;padding:0.75rem 1.5rem;background:#059669;color:white;border-radius:0.75rem;text-decoration:none">← ড্যাশবোর্ডে ফিরুন</a>
      </div></body></html>
    `);
  }
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(PORT, async () => {
  await store.initDB();
  console.log(`Server running on http://localhost:${PORT}`);
});
