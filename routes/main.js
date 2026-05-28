const express = require('express');
const router = express.Router();
const path = require('path');
const multer = require('multer');
const store = require('../data/store');
const img = require('../data/image');
const fs = require('fs');
const { generatePDF } = require('../helpers/pdf');
const svgCaptcha = require('svg-captcha');

const crypto = require('crypto');

// Maintenance mode check
router.use((req, res, next) => {
  const s = store.getSettings();
  if (s.maintenance && s.maintenance.enabled && !req.path.startsWith('/admin')) {
    return res.status(503).send(`
      <!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>মেইনটেন্যান্স</title><link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet">
      <style>body{font-family:'Hind Siliguri',sans-serif;background:#064e3b;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;padding:20px}
      .icon{font-size:64px;margin-bottom:20px}h1{font-size:28px;margin-bottom:10px}p{color:#a7f3d0;font-size:16px;max-width:400px}</style></head>
      <body><div><div class="icon">🔧</div><h1>${s.maintenance.message || 'সাইটটি আপডেট করা হচ্ছে...'}</h1><p>শীঘ্রই আমরা ফিরে আসছি। ধন্যবাদ।</p></div></body></html>
    `);
  }
  next();
});

// Analytics - record every non-admin, non-static visit
router.use((req, res, next) => {
  const p = req.path;
  if (!p.startsWith('/admin') && !/\.(css|js|png|jpg|jpeg|gif|svg|ico|woff2?|ttf|eot|map)$/i.test(p)) {
    store.recordVisit(p, req.ip);
  }
  next();
});

function createUpload(subdir) {
  return multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => {
        const dir = path.join(__dirname, '..', 'public', 'uploads', subdir);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, Date.now() + '-' + crypto.randomBytes(4).toString('hex') + ext);
      }
    }),
    limits: { fileSize: 5 * 1024 * 1024 }
  });
}

const uploadVolunteers = createUpload('volunteers');
const uploadDonorsPublic = createUpload('donors');

function optimizeUpload(req, res, next) {
  if (req.file) {
    img.optimize(req.file.path).catch(() => {}).finally(() => next());
  } else {
    next();
  }
}

router.get('/', (req, res) => {
  const members = store.getMembers();
  const projects = store.getProjects();
  const gallery = store.getGallery();
  const settings = store.getSettings();
  const testimonials = store.getTestimonials();
  const allEvents = store.getEvents();
  const upcomingEvents = allEvents.filter(e => new Date(e.date) >= new Date()).sort((a, b) => new Date(a.date) - new Date(b.date));
  const notices = store.getNotices().reverse().slice(0, 5);
  const news = store.getNews().reverse().slice(0, 3);
  const sliders = store.getSliders().filter(s => s.active !== false).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  res.render('index', { pageTitle: 'হোম', members, projects, gallery, settings, testimonials, upcomingEvents, notices, news, sliders, currentPage: 'home', toastMsg: null, toastType: null });
});

router.get('/about', (req, res) => {
  const settings = store.getSettings();
  res.render('about', { pageTitle: 'আমাদের সম্পর্কে', settings, currentPage: 'about', toastMsg: null, toastType: null });
});

// Speech pages
router.get('/speech/:type', (req, res) => {
  const speaker = store.getSpeech(req.params.type);
  const settings = store.getSettings();
  if (!speaker) return res.redirect('/about');
  const titles = { president: 'সভাপতির বাণী', founder: 'প্রতিষ্ঠাতার বাণী', secretary: 'সাধারণ সম্পাদকের বাণী' };
  res.render('speech', { pageTitle: titles[req.params.type] || 'বাণী', speaker, settings, currentPage: 'about' });
});

router.get('/members', (req, res) => {
  const allMembers = store.getMembers();
  const categories = ['executive', 'founder', 'advisor', 'donor', 'lifetime', 'founding'];
  const categoryNames = {
    executive: 'কার্যনির্বাহী কমিটি',
    founder: 'প্রতিষ্ঠাতা পরিষদ',
    advisor: 'উপদেষ্টা পরিষদ',
    donor: 'দাতা সদস্য তালিকা',
    lifetime: 'আজীবন সদস্য তালিকা',
    founding: 'প্রতিষ্ঠাকালীন সদস্য তালিকা'
  };
  const categoryIcons = {
    executive: 'fa-user-tie',
    founder: 'fa-star',
    advisor: 'fa-handshake',
    donor: 'fa-hand-holding-heart',
    lifetime: 'fa-gem',
    founding: 'fa-calendar-check'
  };
  const grouped = {};
  categories.forEach(cat => {
    const members = allMembers.filter(m => m.category === cat);
    if (members.length) grouped[cat] = members;
  });
  const settings = store.getSettings();
  res.render('members', {
    pageTitle: 'সদস্য', grouped, categories, categoryNames, categoryIcons,
    settings, currentPage: 'সদস্য', toastMsg: null, toastType: null
  });
});

router.get('/member/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const member = store.getMember(id);
  const settings = store.getSettings();
  if (!member) return res.redirect('/members');
  const categoryIcons = { executive:'fa-user-tie', founder:'fa-star', advisor:'fa-handshake', donor:'fa-hand-holding-heart', lifetime:'fa-gem', founding:'fa-calendar-check' };
  const categoryNames = { executive:'কার্যনির্বাহী কমিটি', founder:'প্রতিষ্ঠাতা পরিষদ', advisor:'উপদেষ্টা পরিষদ', donor:'দাতা সদস্য', lifetime:'আজীবন সদস্য', founding:'প্রতিষ্ঠাকালীন সদস্য' };
  res.render('member-detail', { pageTitle: member.name, member, categoryIcon: categoryIcons[member.category] || 'fa-user', categoryName: categoryNames[member.category] || '', settings, currentPage: 'সদস্য' });
});

router.get('/vision-mission', (req, res) => {
  const settings = store.getSettings();
  res.render('vision-mission', { pageTitle: 'ভিশন ও মিশন', settings, currentPage: 'vision-mission' });
});

router.get('/projects', (req, res) => {
  const projects = store.getProjects();
  const settings = store.getSettings();
  res.render('projects', { pageTitle: 'প্রকল্প', projects, settings, currentPage: 'projects', toastMsg: null, toastType: null });
});

router.get('/project/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const project = store.getProject(id);
  const settings = store.getSettings();
  if (!project) return res.redirect('/projects');
  res.render('project-detail', { pageTitle: project.title, project, settings, currentPage: 'projects', toastMsg: null });
});

// Blog
router.get('/blog', (req, res) => {
  const blogs = store.getBlogs().reverse();
  const settings = store.getSettings();
  res.render('blog', { pageTitle: 'ব্লগ', blogs, settings, currentPage: 'blog', toastMsg: null, toastType: null });
});

router.get('/blog/:id', (req, res) => {
  const blog = store.getBlogs().find(b => b.id === req.params.id);
  const settings = store.getSettings();
  if (!blog) return res.status(404).send('Blog not found');
  const currentUrl = req.protocol + '://' + req.get('host') + req.originalUrl;
  res.render('blog-single', { 
    pageTitle: blog.title, 
    blog, 
    settings, 
    currentPage: 'blog', 
    toastMsg: null, 
    toastType: null,
    currentUrl,
    metaTitle: blog.title,
    metaDescription: blog.content.substring(0, 150) + '...',
    metaImage: blog.image || settings.logo
  });
});

// Events
router.get('/events', (req, res) => {
  const all = store.getEvents().sort((a, b) => new Date(b.date) - new Date(a.date));
  const page = parseInt(req.query.page) || 1;
  const perPage = 10;
  const totalPages = Math.ceil(all.length / perPage) || 1;
  const events = all.slice((page - 1) * perPage, page * perPage);
  const settings = store.getSettings();
  res.render('events', { pageTitle: 'ইভেন্ট', events, settings, currentPage: 'events', page, totalPages, toastMsg: null, toastType: null });
});

router.get('/events/json', (req, res) => {
  const all = store.getEvents();
  const data = all.map(e => ({
    id: e.id,
    title: e.title,
    start: e.date,
    description: e.description ? e.description.replace(/<[^>]+>/g, '').substring(0, 200) : '',
    url: '/event/' + e.id,
    category: e.type || 'general',
    location: e.location || ''
  }));
  res.json(data);
});

router.get('/event/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const event = store.getEvent(id);
  const settings = store.getSettings();
  if (!event) return res.redirect('/events');
  res.render('event-detail', { pageTitle: event.title, event, settings, currentPage: 'events' });
});

// Volunteer - redirect to new listing
router.get('/volunteer', (req, res) => {
  res.redirect('/volunteers');
});

router.post('/volunteer', (req, res) => {
  const { name, email, phone, address, area, message } = req.body;
  store.addVolunteer({ name, email, phone, address, area, message });
  const settings = store.getSettings();
  res.render('volunteer', { pageTitle: 'স্বেচ্ছাসেবক', settings, currentPage: 'volunteer', toastMsg: 'রেজিস্ট্রেশন সফল! ধন্যবাদ।', toastType: null });
});

// Notices
router.get('/notices', (req, res) => {
  const all = store.getNotices().filter(n => n.status !== 'inactive').reverse();
  const page = parseInt(req.query.page) || 1;
  const perPage = 10;
  const totalPages = Math.ceil(all.length / perPage) || 1;
  const notices = all.slice((page - 1) * perPage, page * perPage);
  const settings = store.getSettings();
  res.render('notices', { pageTitle: 'চিঠি/প্রজ্ঞাপন', notices, settings, currentPage: 'notices', page, totalPages });
});

// News
router.get('/news', (req, res) => {
  const all = store.getNews().reverse();
  const page = parseInt(req.query.page) || 1;
  const perPage = 10;
  const totalPages = Math.ceil(all.length / perPage) || 1;
  const news = all.slice((page - 1) * perPage, page * perPage);
  const settings = store.getSettings();
  res.render('news-list', { pageTitle: 'নিউজ', news, settings, currentPage: 'news', page, totalPages });
});

router.get('/news/:id', (req, res) => {
  const item = store.getNewsItem(parseInt(req.params.id));
  const settings = store.getSettings();
  if (!item) return res.redirect('/news');
  const currentUrl = req.protocol + '://' + req.get('host') + req.originalUrl;
  res.render('news-single', { 
    pageTitle: item.title, 
    item, 
    settings, 
    currentPage: 'news',
    currentUrl,
    metaTitle: item.title,
    metaDescription: item.content.substring(0, 150).replace(/<[^>]+>/g, '') + '...',
    metaImage: item.image || settings.logo
  });
});

// Publications
router.get('/publications', (req, res) => {
  const publications = store.getPublications().reverse();
  const settings = store.getSettings();
  res.render('publications', { pageTitle: 'প্রকাশনা', publications, settings, currentPage: 'publications' });
});

router.get('/publication/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const publications = store.getPublications();
  const item = publications.find(p => p.id === id);
  if (!item) return res.redirect('/publications');
  const settings = store.getSettings();
  res.render('publication-detail', { pageTitle: item.title, item, settings, currentPage: 'publications' });
});

// Video Gallery
router.get('/videos', (req, res) => {
  const videos = store.getVideos().reverse();
  const settings = store.getSettings();
  res.render('videos', { pageTitle: 'ভিডিও গ্যালারি', videos, settings, currentPage: 'videos' });
});

// Blood Donor List
router.get('/blood-donor', (req, res) => {
  const settings = store.getSettings();
  const bg = req.query.bg || '';
  let donors = store.getDonors().filter(d => d.status === 'approved');
  if (bg) donors = donors.filter(d => d.bloodGroup === bg);
  const page = parseInt(req.query.page) || 1;
  const perPage = 10;
  const totalPages = Math.ceil(donors.length / perPage) || 1;
  res.render('blood-donor', { pageTitle: 'রক্তদান কর্মসূচি', donors, settings, currentPage: 'blood-donor', currentBg: bg, page, perPage, totalPages });
});

// Redirect old /donor-registrations to new /donor/register
router.get('/donor-registrations', (req, res) => {
  res.redirect('/donor/register');
});

router.post('/donor-registrations/register', uploadDonorsPublic.single('image'), (req, res) => {
  const { name, email, phone, address, bloodGroup, lastDonate } = req.body;
  const settings = store.getSettings();
  if (!name || !phone || !bloodGroup) {
    return res.render('donor-registrations', { pageTitle: 'ডোনার নিবন্ধন', settings, currentPage: 'donor-registrations', toastMsg: 'দয়া করে প্রয়োজনীয় তথ্য পূরণ করুন।' });
  }
  const data = { name: name.trim(), email, phone, address, bloodGroup, lastDonate };
  if (req.file) {
    data.image = '/uploads/donors/' + req.file.filename;
    img.optimize(req.file.path).catch(() => {});
  }
  store.addDonorRegistration(data);
  res.render('donor-registrations', { pageTitle: 'ডোনার নিবন্ধন', settings, currentPage: 'donor-registrations', toastMsg: 'নিবন্ধন সফল! ধন্যবাদ।' });
});

// Redirect old blood-donation to blood-donor
router.get('/blood-donation', (req, res) => {
  res.redirect(301, '/blood-donor' + (req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : ''));
});

// Generate application ID: APP-YYYYMMDD-XXXX
function generateAppId() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const prefix = `APP-${y}${m}${d}-`;
  const all = store.getVolunteers();
  const today = all.filter(v => v.application_id && v.application_id.startsWith(prefix));
  const seq = today.length + 1;
  return prefix + String(seq).padStart(4, '0');
}

// Generate donor application ID: DNR-YYYYMMDD-XXXX
function generateDonorAppId() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const prefix = `DNR-${y}${m}${d}-`;
  const all = store.getDonors();
  const today = all.filter(v => v.application_id && v.application_id.startsWith(prefix));
  const seq = today.length + 1;
  return prefix + String(seq).padStart(4, '0');
}

// New Volunteer Registration Form
router.get('/volunteer/register', (req, res) => {
  const settings = store.getSettings();
  res.render('volunteer-register', { pageTitle: 'স্বেচ্ছাসেবক নিবন্ধন', settings, currentPage: 'volunteer-register', toastMsg: null, errors: {}, formData: {} });
});

router.post('/volunteer/register', uploadVolunteers.single('photo'), optimizeUpload, (req, res) => {
  const settings = store.getSettings();
  const { name, father_name, mother_name, date_of_birth, gender, blood_group, nid_or_birth_certificate, mobile, email, present_address, permanent_address, education, occupation, skills, interested_work_area, emergency_contact_name, emergency_contact_mobile } = req.body;

  const errors = {};
  if (!name || !name.trim()) errors.name = 'নাম আবশ্যক';
  if (!mobile || !mobile.trim()) errors.mobile = 'মোবাইল নাম্বার আবশ্যক';
  if (!gender) errors.gender = 'লিঙ্গ নির্বাচন করুন';
  if (!present_address || !present_address.trim()) errors.present_address = 'বর্তমান ঠিকানা আবশ্যক';
  if (email && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'বৈধ ইমেইল দিন';
  if (date_of_birth && isNaN(Date.parse(date_of_birth))) errors.date_of_birth = 'বৈধ তারিখ দিন';
  if (req.file && req.file.size > 2 * 1024 * 1024) errors.photo = 'ছবির সাইজ ২এমবির বেশি হতে পারবে না';

  const captchaAnswer = req.body.captcha;
  if (!req.session.captcha || String(captchaAnswer).trim() !== String(req.session.captcha).trim()) {
    errors.captcha = 'যাচাইকরণ নম্বরটি ভুল';
    delete req.session.captcha;
  } else {
    delete req.session.captcha;
  }

  if (Object.keys(errors).length) {
    return res.render('volunteer-register', { pageTitle: 'স্বেচ্ছাসেবক নিবন্ধন', settings, currentPage: 'volunteer-register', toastMsg: null, errors, formData: req.body });
  }

  const application_id = generateAppId();
  const download_token = require('crypto').randomBytes(32).toString('hex');

  const data = {
    name: name.trim(),
    father_name: father_name || '',
    mother_name: mother_name || '',
    date_of_birth: date_of_birth || '',
    gender: gender || '',
    blood_group: blood_group || '',
    nid_or_birth_certificate: nid_or_birth_certificate || '',
    mobile: mobile.trim(),
    email: email ? email.trim() : '',
    present_address: present_address.trim(),
    permanent_address: permanent_address || '',
    education: education || '',
    occupation: occupation || '',
    skills: skills || '',
    interested_work_area: interested_work_area || '',
    emergency_contact_name: emergency_contact_name || '',
    emergency_contact_mobile: emergency_contact_mobile || '',
    photo: req.file ? '/uploads/volunteers/' + req.file.filename : '',
    status: 'pending',
    application_id,
    download_token
  };

  store.addVolunteer(data);
  store.addNotification('নতুন স্বেচ্ছাসেবক', `${name} নিবন্ধন করেছেন`, `/admin/volunteers`, 'success');

  if (settings.emailNotifications) {
    try {
      const { sendMail } = require('../config/mail');
      sendMail({
        to: settings.adminEmail || 'admin@rsywf.org',
        subject: `নতুন স্বেচ্ছাসেবক: ${name}`,
        html: `<h2>নতুন স্বেচ্ছাসেবক নিবন্ধন</h2><p><strong>নাম:</strong> ${name}</p><p><strong>ফোন:</strong> ${mobile}</p><p><strong>আইডি:</strong> ${application_id}</p>`
      }).catch(() => {});
    } catch(e) {}
  }

  res.redirect(`/volunteer/register/success/${application_id}?token=${download_token}`);
});

// Registration Success Page (token protected)
router.get('/volunteer/register/success/:application_id', (req, res) => {
  const { application_id } = req.params;
  const { token } = req.query;
  const settings = store.getSettings();
  const all = store.getVolunteers();
  const volunteer = all.find(v => v.application_id === application_id);
  if (!volunteer) return res.redirect('/volunteer/register');
  if (volunteer.download_token !== token) return res.status(403).send('<h1>403 - অননুমোদিত অ্যাক্সেস</h1><p>টোকেন বৈধ নয়।</p>');
  res.render('volunteer-success', { pageTitle: 'নিবন্ধন সফল', volunteer, settings, currentPage: 'volunteer-register' });
});

// Download Submitted Application PDF (token protected)
router.get('/volunteer/application/:application_id/download', async (req, res) => {
  const { application_id } = req.params;
  const { token } = req.query;
  const settings = store.getSettings();
  const all = store.getVolunteers();
  const volunteer = all.find(v => v.application_id === application_id);
  if (!volunteer) return res.redirect('/volunteer/register');
  if (volunteer.download_token !== token) return res.status(403).send('<h1>403 - অননুমোদিত অ্যাক্সেস</h1><p>টোকেন বৈধ নয়।</p>');
  try {
    const pdf = await generatePDF('volunteer-application-print', { volunteer, settings, pageTitle: 'আবেদন কপি', hostname: req.get('host') });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="volunteer-application-' + application_id + '.pdf"');
    res.send(pdf);
  } catch (e) {
    res.render('volunteer-application-print', { pageTitle: 'আবেদন কপি', volunteer, settings, currentPage: 'volunteer-register', hostname: req.get('host') });
  }
});

// Print Submitted Application (HTML - browser print)
router.get('/volunteer/application/:application_id/print', (req, res) => {
  const { application_id } = req.params;
  const { token } = req.query;
  const settings = store.getSettings();
  const all = store.getVolunteers();
  const volunteer = all.find(v => v.application_id === application_id);
  if (!volunteer) return res.redirect('/volunteer/register');
  if (volunteer.download_token !== token) return res.status(403).send('<h1>403 - অননুমোদিত অ্যাক্সেস</h1><p>টোকেন বৈধ নয়।</p>');
  res.render('volunteer-application-print', { pageTitle: 'আবেদন কপি', volunteer, settings, currentPage: 'volunteer-register', hostname: req.get('host') });
});

// New Donor Registration Form
router.get('/donor/register', (req, res) => {
  const settings = store.getSettings();
  res.render('donor-register', { pageTitle: 'রক্তদাতা নিবন্ধন', settings, currentPage: 'donor-register', toastMsg: null, errors: {}, formData: {} });
});

router.post('/donor/register', uploadDonorsPublic.single('photo'), optimizeUpload, (req, res) => {
  const settings = store.getSettings();
  const { name, father_name, mother_name, date_of_birth, gender, blood_group, age, weight, mobile, email, address, last_donate_date, medical_conditions, message } = req.body;

  const errors = {};
  if (!name || !name.trim()) errors.name = 'নাম আবশ্যক';
  if (!mobile || !mobile.trim()) errors.mobile = 'মোবাইল নাম্বার আবশ্যক';
  if (!gender) errors.gender = 'লিঙ্গ নির্বাচন করুন';
  if (!blood_group) errors.blood_group = 'রক্তের গ্রুপ নির্বাচন করুন';
  if (!address || !address.trim()) errors.address = 'ঠিকানা আবশ্যক';
  if (email && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'বৈধ ইমেইল দিন';
  if (date_of_birth && isNaN(Date.parse(date_of_birth))) errors.date_of_birth = 'বৈধ তারিখ দিন';
  if (req.file && req.file.size > 2 * 1024 * 1024) errors.photo = 'ছবির সাইজ ২এমবির বেশি হতে পারবে না';

  const captchaAnswer = req.body.captcha;
  if (!req.session.captcha || String(captchaAnswer).trim() !== String(req.session.captcha).trim()) {
    errors.captcha = 'যাচাইকরণ নম্বরটি ভুল';
    delete req.session.captcha;
  } else {
    delete req.session.captcha;
  }

  if (Object.keys(errors).length) {
    return res.render('donor-register', { pageTitle: 'রক্তদাতা নিবন্ধন', settings, currentPage: 'donor-register', toastMsg: null, errors, formData: req.body });
  }

  const application_id = generateDonorAppId();
  const download_token = crypto.randomBytes(32).toString('hex');

  const data = {
    name: name.trim(),
    father_name: father_name || '',
    mother_name: mother_name || '',
    date_of_birth: date_of_birth || '',
    gender: gender || '',
    blood_group: blood_group || '',
    age: age || '',
    weight: weight || '',
    mobile: mobile.trim(),
    email: email ? email.trim() : '',
    address: address.trim(),
    last_donate_date: last_donate_date || '',
    medical_conditions: medical_conditions || '',
    message: message || '',
    photo: req.file ? '/uploads/donors/' + req.file.filename : '',
    status: 'pending',
    application_id,
    download_token
  };

  store.addDonor(data);
  store.addNotification('নতুন রক্তদাতা', `${name} নিবন্ধন করেছেন`, `/admin/donors`, 'success');

  if (settings.emailNotifications) {
    try {
      const { sendMail } = require('../config/mail');
      sendMail({
        to: settings.adminEmail || 'admin@rsywf.org',
        subject: `নতুন রক্তদাতা: ${name}`,
        html: `<h2>নতুন রক্তদাতা নিবন্ধন</h2><p><strong>নাম:</strong> ${name}</p><p><strong>ফোন:</strong> ${mobile}</p><p><strong>রক্তের গ্রুপ:</strong> ${blood_group}</p><p><strong>আইডি:</strong> ${application_id}</p>`
      }).catch(() => {});
    } catch(e) {}
  }

  res.redirect(`/donor/register/success/${application_id}?token=${download_token}`);
});

// Donor Registration Success Page (token protected)
router.get('/donor/register/success/:application_id', (req, res) => {
  const { application_id } = req.params;
  const { token } = req.query;
  const settings = store.getSettings();
  const all = store.getDonors();
  const donor = all.find(v => v.application_id === application_id);
  if (!donor) return res.redirect('/donor/register');
  if (donor.download_token !== token) return res.status(403).send('<h1>403 - অননুমোদিত অ্যাক্সেস</h1><p>টোকেন বৈধ নয়।</p>');
  res.render('donor-success', { pageTitle: 'নিবন্ধন সফল', donor, settings, currentPage: 'donor-register' });
});

// Download Donor Submitted Application PDF (token protected)
router.get('/donor/application/:application_id/download', async (req, res) => {
  const { application_id } = req.params;
  const { token } = req.query;
  const settings = store.getSettings();
  const all = store.getDonors();
  const donor = all.find(v => v.application_id === application_id);
  if (!donor) return res.redirect('/donor/register');
  if (donor.download_token !== token) return res.status(403).send('<h1>403 - অননুমোদিত অ্যাক্সেস</h1><p>টোকেন বৈধ নয়।</p>');
  try {
    const pdf = await generatePDF('donor-application-print', { donor, settings, pageTitle: 'আবেদন কপি', hostname: req.get('host') });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="donor-application-' + application_id + '.pdf"');
    res.send(pdf);
  } catch (e) {
    res.render('donor-application-print', { pageTitle: 'আবেদন কপি', donor, settings, currentPage: 'donor-register', hostname: req.get('host') });
  }
});

// Print Donor Submitted Application (HTML - browser print)
router.get('/donor/application/:application_id/print', (req, res) => {
  const { application_id } = req.params;
  const { token } = req.query;
  const settings = store.getSettings();
  const all = store.getDonors();
  const donor = all.find(v => v.application_id === application_id);
  if (!donor) return res.redirect('/donor/register');
  if (donor.download_token !== token) return res.status(403).send('<h1>403 - অননুমোদিত অ্যাক্সেস</h1><p>টোকেন বৈধ নয়।</p>');
  res.render('donor-application-print', { pageTitle: 'আবেদন কপি', donor, settings, currentPage: 'donor-register', hostname: req.get('host') });
});

// Redirect old /member-register to new /volunteer/register
router.get('/member-register', (req, res) => {
  res.redirect('/volunteer/register');
});

// Volunteers - Public Listing (approved only, paginated 10 per page)
router.get('/volunteers', (req, res) => {
  const all = store.getVolunteers().filter(v => v.status === 'approved');
  const page = parseInt(req.query.page) || 1;
  const perPage = 10;
  const totalPages = Math.ceil(all.length / perPage) || 1;
  const totalCount = all.length;
  const volunteers = all.slice((page - 1) * perPage, page * perPage);
  const settings = store.getSettings();
  res.render('volunteers', { pageTitle: 'ভলেন্টিয়া', volunteers, page, totalPages, totalCount, settings, currentPage: 'volunteers', toastMsg: null });
});

// Volunteer Detail Page
router.get('/volunteer/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const volunteer = store.getVolunteer(id);
  const settings = store.getSettings();
  if (!volunteer || volunteer.status !== 'approved') {
    return res.redirect('/volunteers');
  }
  res.render('volunteer-detail', { pageTitle: volunteer.name, volunteer, settings, currentPage: 'volunteer-detail', toastMsg: null });
});

// Registration Success Page
router.get('/registration/:id/success', (req, res) => {
  const id = parseInt(req.params.id);
  const volunteer = store.getVolunteer(id);
  const settings = store.getSettings();
  if (!volunteer) return res.redirect('/volunteer/register');
  res.render('volunteer-receipt', { pageTitle: 'নিবন্ধন সফল', volunteer, settings, currentPage: 'volunteer-register', printMode: false });
});

// Registration Download Copy (A4 print friendly)
router.get('/registration/:id/copy', (req, res) => {
  const id = parseInt(req.params.id);
  const volunteer = store.getVolunteer(id);
  const settings = store.getSettings();
  if (!volunteer) return res.redirect('/volunteer/register');
  res.render('volunteer-receipt', { pageTitle: 'নিবন্ধন কপি', volunteer, settings, currentPage: 'volunteer-register', printMode: true });
});

// Oxygen Service
router.get('/oxygen-service', (req, res) => {
  const settings = store.getSettings();
  res.render('oxygen-service', { pageTitle: 'ফ্রি অক্সিজেন সিলিন্ডার সেবা', settings, currentPage: 'oxygen-service' });
});

// Nebulizer Service
router.get('/nebulizer-service', (req, res) => {
  const settings = store.getSettings();
  res.render('nebulizer-service', { pageTitle: 'ফ্রি নেবুলাইজার সেবা', settings, currentPage: 'nebulizer-service' });
});

function normalizeGalleryItem(item) {
  return {
    ...item,
    title: item.title || '',
    caption: item.caption || '',
    description: item.description || '',
    slug: item.slug || '',
    project_id: item.project_id || null,
    category: item.category || 'other',
    year: item.year || (item.createdAt ? new Date(item.createdAt).getFullYear() : new Date().getFullYear()),
    event_date: item.event_date || null,
    location: item.location || '',
    photographer: item.photographer || '',
    tags: item.tags || '',
    status: item.status || 'published',
    featured: item.featured || false,
    sort_order: item.sort_order || 0,
    alt_text: item.alt_text || '',
    updated_at: item.updated_at || item.createdAt
  };
}

router.get('/gallery', (req, res) => {
  let all = store.getGallery().map(normalizeGalleryItem);

  // Filters
  const { project, year, category, search } = req.query;

  // Only show published items
  all = all.filter(g => g.status === 'published');

  if (project) all = all.filter(g => String(g.project_id) === project);
  if (year) all = all.filter(g => String(g.year) === year);
  if (category) all = all.filter(g => g.category === category);
  if (search) {
    const q = search.toLowerCase();
    all = all.filter(g => (g.title + ' ' + g.caption + ' ' + g.description).toLowerCase().includes(q));
  }

  // Sort: featured first, then sort_order, then event_date desc, then createdAt desc
  all.sort((a, b) => {
    if (b.featured !== a.featured) return b.featured ? 1 : -1;
    if ((a.sort_order || 0) !== (b.sort_order || 0)) return (a.sort_order || 0) - (b.sort_order || 0);
    return new Date(b.event_date || b.createdAt) - new Date(a.event_date || a.createdAt);
  });

  const projects = store.getProjects();
  const years = [...new Set(all.map(g => g.year).filter(Boolean))].sort((a, b) => b - a);
  const categories = [...new Set(all.map(g => g.category).filter(Boolean))].sort();

  const page = parseInt(req.query.page) || 1;
  const perPage = 20;
  const totalItems = all.length;
  const totalPages = Math.ceil(totalItems / perPage) || 1;
  const gallery = all.slice((page - 1) * perPage, page * perPage);

  const settings = store.getSettings();
  res.render('gallery', {
    pageTitle: 'গ্যালারি', gallery, settings, currentPage: 'gallery',
    page, totalPages, totalItems,
    projects, years, categories,
    query: req.query,
    toastMsg: null, toastType: null
  });
});

router.get('/contact', (req, res) => {
  const settings = store.getSettings();
  res.render('contact', { pageTitle: 'যোগাযোগ', settings, currentPage: 'contact', toastMsg: null, toastType: null, errors: null, formData: null });
});

router.post('/contact', async (req, res) => {
  const { name, email, phone, message } = req.body;
  const settings = store.getSettings();
  const captchaAnswer = req.body.captcha;
  const errors = {};
  if (!req.session.captcha || String(captchaAnswer).trim() !== String(req.session.captcha).trim()) {
    errors.captcha = 'যাচাইকরণ নম্বরটি ভুল';
    delete req.session.captcha;
  } else {
    delete req.session.captcha;
  }
  if (Object.keys(errors).length) {
    return res.render('contact', { pageTitle: 'যোগাযোগ', settings, currentPage: 'contact', toastMsg: null, errors, formData: req.body });
  }
  store.addContact({ name, email, phone, message });
  store.addNotification('নতুন বার্তা', `${name} থেকে বার্তা`, `/admin/contacts`, 'info');
  if (settings.emailNotifications) {
    try {
      const { sendMail } = require('../config/mail');
      await sendMail({
        to: settings.adminEmail || 'admin@rsywf.org',
        subject: `নতুন বার্তা: ${req.body.subject || ''}`,
        html: `<h2>নতুন বার্তা</h2><p><strong>নাম:</strong> ${name}</p><p><strong>ইমেইল:</strong> ${email}</p><p><strong>ফোন:</strong> ${phone || 'N/A'}</p><p><strong>বার্তা:</strong> ${message}</p>`
      });
    } catch(e) { console.error('Email failed:', e.message); }
  }
  res.render('contact', { pageTitle: 'যোগাযোগ', settings, currentPage: 'contact', toastMsg: 'বার্তা পাঠানো হয়েছে! ধন্যবাদ।', toastType: null });
});

router.get('/faq', (req, res) => {
  const settings = store.getSettings();
  res.render('faq', { pageTitle: 'FAQ / জিজ্ঞাসা', settings, currentPage: 'faq' });
});

router.get('/terms', (req, res) => {
  const settings = store.getSettings();
  res.render('terms', { pageTitle: 'শর্তাবলী', settings, currentPage: 'terms' });
});

router.get('/privacy', (req, res) => {
  const settings = store.getSettings();
  res.render('privacy', { pageTitle: 'গোপনীয়তা নীতি', settings, currentPage: 'privacy' });
});

// CAPTCHA route
router.get('/captcha', (req, res) => {
  const captcha = svgCaptcha.createMathExpr({ mathMin: 1, mathMax: 20, mathOperator: '+', noise: 2, color: true });
  req.session.captcha = captcha.text;
  res.type('svg');
  res.send(captcha.data);
});

router.post('/captcha/verify', (req, res) => {
  const { answer } = req.body;
  const ok = req.session.captcha && String(answer).trim() === String(req.session.captcha).trim();
  if (ok) delete req.session.captcha;
  res.json({ ok });
});

// QR Code Verification Page
router.get('/verify/volunteer/:id', (req, res) => {
  const { id } = req.params;
  const settings = store.getSettings();
  const volunteers = store.getVolunteers();
  const volunteer = volunteers.find(v => v.volunteer_id === id || v.application_id === id || String(v.id) === id);
  if (!volunteer) {
    return res.render('verify-result', { pageTitle: 'ভেরিফিকেশন', valid: false, settings, currentPage: null });
  }
  res.render('verify-result', { pageTitle: 'ভেরিফিকেশন', valid: true, volunteer, settings, currentPage: null });
});

module.exports = router;
