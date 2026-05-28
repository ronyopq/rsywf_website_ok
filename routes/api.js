const express = require('express');
const router = express.Router();
const store = require('../data/store');

// সব API রুট /api দিয়ে প্রিফিক্সড

// GET /api/members — অনুমোদিত সদস্যদের তালিকা
router.get('/members', (req, res) => {
  try {
    const members = store.getMembers().filter(m => m.status === 'approved');
    res.json({ success: true, count: members.length, data: members });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/projects — সব প্রকল্প (active আগে)
router.get('/projects', (req, res) => {
  try {
    const projects = store.getProjects();
    res.json({ success: true, count: projects.length, data: projects });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/blogs — প্যাজিনেশনসহ ব্লগ (?page=1&limit=10)
router.get('/blogs', (req, res) => {
  try {
    let blogs = store.getBlogs();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const start = (page - 1) * limit;
    const paginated = blogs.slice(start, start + limit);
    res.json({ success: true, page, limit, total: blogs.length, data: paginated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/events — সব আসন্ন ইভেন্ট
router.get('/events', (req, res) => {
  try {
    const events = store.getEvents();
    res.json({ success: true, count: events.length, data: events });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/gallery — প্যাজিনেশনসহ গ্যালারি (?page=1&limit=20)
router.get('/gallery', (req, res) => {
  try {
    let gallery = store.getGallery();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const start = (page - 1) * limit;
    const paginated = gallery.slice(start, start + limit);
    res.json({ success: true, page, limit, total: gallery.length, data: paginated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/news — সব নিউজ
router.get('/news', (req, res) => {
  try {
    res.json({ success: true, data: store.getNews() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/notices — সব নোটিশ
router.get('/notices', (req, res) => {
  try {
    res.json({ success: true, data: store.getNotices() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/publications — সব প্রকাশনা
router.get('/publications', (req, res) => {
  try {
    res.json({ success: true, data: store.getPublications() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/volunteers — অনুমোদিত স্বেচ্ছাসেবক
router.get('/volunteers', (req, res) => {
  try {
    const vols = store.getVolunteers().filter(v => v.status === 'approved');
    res.json({ success: true, count: vols.length, data: vols });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/donors — রক্তদাতাদের তালিকা
router.get('/donors', (req, res) => {
  try {
    res.json({ success: true, data: store.getDonors() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/testimonials
router.get('/testimonials', (req, res) => {
  try {
    res.json({ success: true, data: store.getTestimonials() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/sliders — সক্রিয় স্লাইডার সর্টেড
router.get('/sliders', (req, res) => {
  try {
    const sliders = store.getSliders().filter(s => s.active !== false).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    res.json({ success: true, data: sliders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/settings — পাবলিক সেটিংস (কোনো সিক্রেট নয়)
router.get('/settings', (req, res) => {
  try {
    const s = store.getSettings();
    res.json({
      success: true, data: {
        orgName: s.orgName, orgNameEn: s.orgNameEn, tagline: s.tagline,
        address: s.address, phone: s.phone, email: s.email,
        social: s.social, about: s.about
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
