// JSON file-based store (original) — used as fallback when MySQL is not available
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DATA_DIR = __dirname;
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const MEMBERS_FILE = path.join(DATA_DIR, 'members.json');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');
const GALLERY_FILE = path.join(DATA_DIR, 'gallery.json');
const CONTACTS_FILE = path.join(DATA_DIR, 'contacts.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const BLOGS_FILE = path.join(DATA_DIR, 'blogs.json');
const EVENTS_FILE = path.join(DATA_DIR, 'events.json');
const VOLUNTEERS_FILE = path.join(DATA_DIR, 'volunteers.json');
const TESTIMONIALS_FILE = path.join(DATA_DIR, 'testimonials.json');
const NOTICES_FILE = path.join(DATA_DIR, 'notices.json');
const NEWS_FILE = path.join(DATA_DIR, 'news.json');
const PUBLICATIONS_FILE = path.join(DATA_DIR, 'publications.json');
const DONORS_FILE = path.join(DATA_DIR, 'donors.json');
const VIDEO_GALLERY_FILE = path.join(DATA_DIR, 'video_gallery.json');
const MEMBER_REG_FILE = path.join(DATA_DIR, 'member-registrations.json');
const DONOR_REG_FILE = path.join(DATA_DIR, 'donor-registrations.json');
const SLIDERS_FILE = path.join(DATA_DIR, 'sliders.json');
const ANALYTICS_FILE = path.join(DATA_DIR, 'analytics.json');
const ACTIVITIES_FILE = path.join(DATA_DIR, 'activities.json');
const NOTIFICATIONS_FILE = path.join(DATA_DIR, 'notifications.json');

function readJSON(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return []; } }
function writeJSON(file, data) { fs.writeFileSync(file, JSON.stringify(data, null, 2)); }

function initFile(file, defaultData) { if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(defaultData, null, 2)); }

!fs.existsSync(DATA_DIR) && fs.mkdirSync(DATA_DIR, { recursive: true });
initFile(USERS_FILE, []);
initFile(MEMBERS_FILE, []);
initFile(PROJECTS_FILE, []);
initFile(GALLERY_FILE, []);
initFile(CONTACTS_FILE, []);
initFile(SETTINGS_FILE, {});
initFile(BLOGS_FILE, []);
initFile(EVENTS_FILE, []);
initFile(VOLUNTEERS_FILE, []);
initFile(TESTIMONIALS_FILE, []);
initFile(NOTICES_FILE, []);
initFile(NEWS_FILE, []);
initFile(PUBLICATIONS_FILE, []);
initFile(DONORS_FILE, []);
initFile(VIDEO_GALLERY_FILE, []);
initFile(MEMBER_REG_FILE, []);
initFile(DONOR_REG_FILE, []);
initFile(SLIDERS_FILE, []);
initFile(ANALYTICS_FILE, { totalVisits: 0, todayVisits: 0, lastVisitDate: null, pageViews: {}, visitsByDay: [] });
initFile(ACTIVITIES_FILE, []);
initFile(NOTIFICATIONS_FILE, []);

// Seed default admin
const users = readJSON(USERS_FILE);
if (users.length === 0) {
  users.push({ id: 1, username: 'admin', password: bcrypt.hashSync('admin123', 10), name: 'প্রশাসক', role: 'super_admin' });
  writeJSON(USERS_FILE, users);
}

// Seed settings
const settings = readJSON(SETTINGS_FILE);
if (!settings.orgName) {
  Object.assign(settings, {
    orgName: 'RSYWF', orgFullName: 'Rangamati Social Youth Welfare Foundation', tagline: 'সমাজের জন্য পরিবর্তন', email: 'info@rsywf.org',
    phone: '+৮৮০ ১৭১২৩৪৫৬৭৮', address: 'ঢাকা, বাংলাদেশ',
    aboutTitle: 'আমাদের সম্পর্কে', aboutText: 'আমরা একটি অলাভজনক সংগঠন...',
    heroTitle: 'স্বপ্ন দেখি, পরিবর্তন আনি', heroSubtitle: 'একটি উন্নত সমাজ গঠনে আমরা প্রতিশ্রুতিবদ্ধ',
    adminEmail: 'admin@rsywf.org', emailNotifications: true, logo: '',
    social: { facebook: '', youtube: '', twitter: '', instagram: '', linkedin: '' },
    homepageSections: { hero: { enabled: true, order: 1 }, stats: { enabled: true, order: 2 }, about: { enabled: true, order: 3 }, projects: { enabled: true, order: 4 }, speeches: { enabled: true, order: 5 }, events: { enabled: true, order: 6 }, news: { enabled: true, order: 7 }, notices: { enabled: true, order: 8 }, cta: { enabled: true, order: 9 } },
    footer: { creditText: '', showSocial: true, showContact: true },
    seo: { metaDescription: '', googleAnalyticsId: '', metaKeywords: '' },
    maintenance: { enabled: false, message: 'সাইটটি আপডেট করা হচ্ছে...' }
  });
  writeJSON(SETTINGS_FILE, settings);
}

// Seed members
const members = readJSON(MEMBERS_FILE);
if (members.length === 0) {
  const sample = [
    { name: 'ড. আব্দুল করিম', role: 'সভাপতি', bio: 'প্রতিষ্ঠাতা ও সভাপতি', category: 'executive', image: null },
    { name: 'মোঃ রহিম উদ্দিন', role: 'সাধারণ সম্পাদক', bio: 'দায়িত্বপ্রাপ্ত', category: 'executive', image: null },
    { name: 'শামীমা আক্তার', role: 'সহ-সভাপতি', bio: 'নারী উন্নয়ন', category: 'executive', image: null },
    { name: 'প্রফেসর ড. ইউনুছ', role: 'প্রতিষ্ঠাতা', bio: 'প্রতিষ্ঠাতা পরিষদ সদস্য', category: 'founder', image: null },
    { name: 'মির্জা গোলাম হাফিজ', role: 'প্রতিষ্ঠাতা সদস্য', bio: 'প্রতিষ্ঠাতা পরিষদ', category: 'founder', image: null },
    { name: 'ড. মুহাম্মদ ইউনূস', role: 'প্রধান উপদেষ্টা', bio: 'উপদেষ্টা', category: 'advisor', image: null },
    { name: 'এ্যাড. সৈয়দা রিজওয়ানা', role: 'উপদেষ্টা', bio: 'উপদেষ্টা পরিষদ', category: 'advisor', image: null },
    { name: 'জনাব কামাল হোসেন', role: 'দাতা সদস্য', bio: 'আর্থিক সহায়তা', category: 'donor', image: null },
    { name: 'মিসেস নুরজাহান', role: 'দাতা সদস্য', bio: 'সমাজসেবী', category: 'donor', image: null },
    { name: 'এম এ হান্নান', role: 'আজীবন সদস্য', bio: 'বিশিষ্ট সমাজসেবক', category: 'lifetime', image: null },
    { name: 'ডা. জাহানারা ইমাম', role: 'আজীবন সদস্য', bio: 'চিকিৎসক ও সমাজকর্মী', category: 'lifetime', image: null },
    { name: 'মোশাররফ হোসেন', role: 'প্রতিষ্ঠাকালীন সদস্য', bio: 'প্রতিষ্ঠাকালীন সদস্য', category: 'founding', image: null }
  ];
  sample.forEach((m, i) => members.push({ id: i + 1, ...m, createdAt: new Date().toISOString() }));
  writeJSON(MEMBERS_FILE, members);
}

// Seed projects
const projects = readJSON(PROJECTS_FILE);
if (projects.length === 0) {
  const seed = [
    { title: 'শীতবস্ত্র বিতরণ', description: 'শীতার্ত মানুষের মাঝে শীতবস্ত্র বিতরণ', location: 'বাংলাদেশ', image: null },
    { title: 'ইফতার কর্মসূচি', description: 'পবিত্র রমজান মাসে রোজাদারদের মাঝে ইফতার বিতরণ', location: 'বাংলাদেশ', image: null },
    { title: 'বৃক্ষরোপন কর্মসূচি', description: 'পরিবেশ রক্ষায় বৃক্ষরোপন', location: 'বাংলাদেশ', image: null },
    { title: 'মেধাবৃত্তি প্রকল্প', description: 'মেধাবী শিক্ষার্থীদের জন্য বৃত্তি', location: 'বাংলাদেশ', image: null },
    { title: 'রক্তদান কর্মসূচি', description: 'নিয়মিত রক্তদান ক্যাম্প', location: 'বাংলাদেশ', image: null },
    { title: 'খাদ্য বিতরণ', description: 'দুস্থ ও অসহায় মানুষের মাঝে খাদ্য বিতরণ', location: 'বাংলাদেশ', image: null }
  ];
  seed.forEach((p, i) => projects.push({ id: i + 1, ...p, status: 'active', createdAt: new Date().toISOString() }));
  writeJSON(PROJECTS_FILE, projects);
}

function crud(FILE) {
  return {
    getAll: () => readJSON(FILE),
    get: (id) => readJSON(FILE).find(x => x.id === id),
    add: (data) => { const list = readJSON(FILE); const id = list.length ? Math.max(...list.map(x => x.id)) + 1 : 1; list.push({ id, ...data, createdAt: new Date().toISOString() }); writeJSON(FILE, list); return id; },
    update: (id, data) => { const list = readJSON(FILE); const idx = list.findIndex(x => x.id === id); if (idx === -1) return false; list[idx] = { ...list[idx], ...data }; writeJSON(FILE, list); return true; },
    delete: (id) => { writeJSON(FILE, readJSON(FILE).filter(x => x.id !== id)); return true; }
  };
}

const blogs = crud(BLOGS_FILE);
const events = crud(EVENTS_FILE);
const volunteers = crud(VOLUNTEERS_FILE);
const testimonials = crud(TESTIMONIALS_FILE);
const notices = crud(NOTICES_FILE);
const news = crud(NEWS_FILE);
const publications = crud(PUBLICATIONS_FILE);
const donors = crud(DONORS_FILE);
const videos = crud(VIDEO_GALLERY_FILE);
const memberRegs = crud(MEMBER_REG_FILE);

const uniqueIPsByDay = new Map();

function recordVisit(pagePath, ip) {
  const analytics = readJSON(ANALYTICS_FILE);
  const today = new Date().toISOString().split('T')[0];
  if (analytics.lastVisitDate !== today) { analytics.todayVisits = 0; analytics.lastVisitDate = today; }
  analytics.totalVisits = (analytics.totalVisits || 0) + 1;
  analytics.todayVisits = (analytics.todayVisits || 0) + 1;
  if (!analytics.pageViews[pagePath]) analytics.pageViews[pagePath] = 0;
  analytics.pageViews[pagePath]++;
  let dayEntry = analytics.visitsByDay.find(d => d.date === today);
  if (dayEntry) { dayEntry.count++; }
  else { analytics.visitsByDay.push({ date: today, count: 1, uniqueCount: 0 }); dayEntry = analytics.visitsByDay[analytics.visitsByDay.length - 1]; }
  if (!uniqueIPsByDay.has(today)) uniqueIPsByDay.set(today, new Set());
  const todayIPs = uniqueIPsByDay.get(today);
  if (ip) todayIPs.add(ip);
  dayEntry.uniqueCount = todayIPs.size;
  if (analytics.visitsByDay.length > 90) analytics.visitsByDay = analytics.visitsByDay.slice(-90);
  writeJSON(ANALYTICS_FILE, analytics);
}

function getAnalytics() { return readJSON(ANALYTICS_FILE); }

module.exports = {
  getUsers: () => readJSON(USERS_FILE),
  getUser: (username) => readJSON(USERS_FILE).find(u => u.username === username),
  getUserById: (id) => readJSON(USERS_FILE).find(u => u.id === id),
  addUser: (data) => { const list = readJSON(USERS_FILE); const id = list.length ? Math.max(...list.map(u => u.id)) + 1 : 1; list.push({ id, ...data, createdAt: new Date().toISOString() }); writeJSON(USERS_FILE, list); return id; },
  updateUser: (id, data) => { const list = readJSON(USERS_FILE); const idx = list.findIndex(u => u.id === id); if (idx === -1) return false; list[idx] = { ...list[idx], ...data }; writeJSON(USERS_FILE, list); return true; },
  deleteUser: (id) => { writeJSON(USERS_FILE, readJSON(USERS_FILE).filter(u => u.id !== id)); return true; },
  verifyUser: (username, password) => { const user = readJSON(USERS_FILE).find(u => u.username === username); if (user && bcrypt.compareSync(password, user.password)) return user; return null; },
  changePassword: (id, newPassword) => { const users = readJSON(USERS_FILE); const idx = users.findIndex(u => u.id === id); if (idx === -1) return false; users[idx].password = bcrypt.hashSync(newPassword, 10); writeJSON(USERS_FILE, users); return true; },
  getSettings: () => readJSON(SETTINGS_FILE),
  updateSettings: (data) => { const s = readJSON(SETTINGS_FILE); const nested = ['social', 'footer', 'seo', 'homepageSections', 'maintenance']; for (const [key, val] of Object.entries(data)) { if (nested.includes(key) && typeof val === 'object' && val !== null) { s[key] = { ...(s[key] || {}), ...val }; } else { s[key] = val; } } writeJSON(SETTINGS_FILE, s); return s; },
  getSpeech: (type) => { const key = 'speech' + type.charAt(0).toUpperCase() + type.slice(1); const s = readJSON(SETTINGS_FILE); const data = s[key] || null; if (data && typeof data.paragraphs === 'string') data.paragraphs = data.paragraphs.split('\n').filter(p => p.trim()); return data; },
  updateSpeech: (type, data) => { const key = 'speech' + type.charAt(0).toUpperCase() + type.slice(1); const s = readJSON(SETTINGS_FILE); s[key] = { ...s[key], ...data }; writeJSON(SETTINGS_FILE, s); return s[key]; },
  getMembers: () => readJSON(MEMBERS_FILE),
  getMember: (id) => readJSON(MEMBERS_FILE).find(m => m.id === id),
  addMember: (data) => { const list = readJSON(MEMBERS_FILE); const id = list.length ? Math.max(...list.map(m => m.id)) + 1 : 1; list.push({ id, ...data, createdAt: new Date().toISOString() }); writeJSON(MEMBERS_FILE, list); return id; },
  updateMember: (id, data) => { const list = readJSON(MEMBERS_FILE); const idx = list.findIndex(m => m.id === id); if (idx === -1) return false; list[idx] = { ...list[idx], ...data }; writeJSON(MEMBERS_FILE, list); return true; },
  deleteMember: (id) => { writeJSON(MEMBERS_FILE, readJSON(MEMBERS_FILE).filter(m => m.id !== id)); return true; },
  getProjects: () => readJSON(PROJECTS_FILE),
  getProject: (id) => readJSON(PROJECTS_FILE).find(p => p.id === id),
  addProject: (data) => { const list = readJSON(PROJECTS_FILE); const id = list.length ? Math.max(...list.map(p => p.id)) + 1 : 1; list.push({ id, ...data, createdAt: new Date().toISOString() }); writeJSON(PROJECTS_FILE, list); return id; },
  updateProject: (id, data) => { const list = readJSON(PROJECTS_FILE); const idx = list.findIndex(p => p.id === id); if (idx === -1) return false; list[idx] = { ...list[idx], ...data }; writeJSON(PROJECTS_FILE, list); return true; },
  deleteProject: (id) => { writeJSON(PROJECTS_FILE, readJSON(PROJECTS_FILE).filter(p => p.id !== id)); return true; },
  getGallery: () => readJSON(GALLERY_FILE),
  addGallery: (data) => { const list = readJSON(GALLERY_FILE); const id = list.length ? Math.max(...list.map(g => g.id)) + 1 : 1; list.push({ id, ...data, createdAt: new Date().toISOString() }); writeJSON(GALLERY_FILE, list); return id; },
  updateGallery: (id, data) => { const list = readJSON(GALLERY_FILE); const idx = list.findIndex(g => g.id === id); if (idx === -1) return false; list[idx] = { ...list[idx], ...data, updatedAt: new Date().toISOString() }; writeJSON(GALLERY_FILE, list); return true; },
  deleteGallery: (id) => { writeJSON(GALLERY_FILE, readJSON(GALLERY_FILE).filter(g => g.id !== id)); return true; },
  getContacts: () => readJSON(CONTACTS_FILE),
  addContact: (data) => { const list = readJSON(CONTACTS_FILE); const id = list.length ? Math.max(...list.map(c => c.id)) + 1 : 1; list.push({ id, ...data, read: false, createdAt: new Date().toISOString() }); writeJSON(CONTACTS_FILE, list); return id; },
  markContactRead: (id) => { const list = readJSON(CONTACTS_FILE); const idx = list.findIndex(c => c.id === id); if (idx === -1) return false; list[idx].read = true; writeJSON(CONTACTS_FILE, list); return true; },
  deleteContact: (id) => { writeJSON(CONTACTS_FILE, readJSON(CONTACTS_FILE).filter(c => c.id !== id)); return true; },
  getBlogs: blogs.getAll, getBlog: blogs.get, addBlog: blogs.add, updateBlog: blogs.update, deleteBlog: blogs.delete,
  getEvents: events.getAll, getEvent: events.get, addEvent: events.add, updateEvent: events.update, deleteEvent: events.delete,
  getVolunteers: volunteers.getAll, getVolunteer: volunteers.get, addVolunteer: (data) => volunteers.add({ ...data, status: 'pending' }), updateVolunteer: volunteers.update, deleteVolunteer: volunteers.delete,
  getTestimonials: testimonials.getAll, addTestimonial: testimonials.add, updateTestimonial: testimonials.update, deleteTestimonial: testimonials.delete,
  getNotices: notices.getAll, getNotice: notices.get, addNotice: notices.add, updateNotice: notices.update, deleteNotice: notices.delete,
  getNews: news.getAll, getNewsItem: news.get, addNews: news.add, updateNews: news.update, deleteNews: news.delete,
  getPublications: publications.getAll, addPublication: publications.add, deletePublication: publications.delete,
  getDonors: donors.getAll, getDonor: donors.get, addDonor: (data) => donors.add({ ...data, bloodGroup: data.bloodGroup || data.blood_group, status: data.status || 'approved' }), updateDonor: donors.update, deleteDonor: donors.delete,
  getVideos: videos.getAll, addVideo: videos.add, deleteVideo: videos.delete,
  getMemberRegistrations: memberRegs.getAll, addMemberRegistration: memberRegs.add, deleteMemberRegistration: memberRegs.delete,
  getDonorRegistrations: () => readJSON(DONOR_REG_FILE),
  addDonorRegistration: (data) => { const list = readJSON(DONOR_REG_FILE); const id = list.length ? Math.max(...list.map(d => d.id)) + 1 : 1; list.push({ id, ...data, createdAt: new Date().toISOString() }); writeJSON(DONOR_REG_FILE, list); return id; },
  deleteDonorRegistration: (id) => { writeJSON(DONOR_REG_FILE, readJSON(DONOR_REG_FILE).filter(d => d.id !== id)); return true; },
  getSliders: () => readJSON(SLIDERS_FILE),
  getSlider: (id) => readJSON(SLIDERS_FILE).find(s => s.id === id),
  addSlider: (data) => { const list = readJSON(SLIDERS_FILE); const id = list.length ? Math.max(...list.map(s => s.id)) + 1 : 1; list.push({ id, ...data, createdAt: new Date().toISOString() }); writeJSON(SLIDERS_FILE, list); return id; },
  updateSlider: (id, data) => { const list = readJSON(SLIDERS_FILE); const idx = list.findIndex(s => s.id === id); if (idx === -1) return false; list[idx] = { ...list[idx], ...data }; writeJSON(SLIDERS_FILE, list); return true; },
  deleteSlider: (id) => { writeJSON(SLIDERS_FILE, readJSON(SLIDERS_FILE).filter(s => s.id !== id)); return true; },
  recordVisit, getAnalytics,
  getActivities: () => readJSON(ACTIVITIES_FILE).reverse(),
  addActivity: (user, action, target, details) => { const list = readJSON(ACTIVITIES_FILE); list.push({ id: list.length + 1, user, action, target, details, createdAt: new Date().toISOString() }); if (list.length > 500) writeJSON(ACTIVITIES_FILE, list.slice(-500)); else writeJSON(ACTIVITIES_FILE, list); },
  getNotifications: () => readJSON(NOTIFICATIONS_FILE),
  getUnreadNotificationCount: () => readJSON(NOTIFICATIONS_FILE).filter(n => !n.read).length,
  addNotification: (title, message, link, type) => { const list = readJSON(NOTIFICATIONS_FILE); list.push({ id: list.length + 1, title, message, link, type: type || 'info', read: false, createdAt: new Date().toISOString() }); if (list.length > 200) writeJSON(NOTIFICATIONS_FILE, list.slice(-200)); else writeJSON(NOTIFICATIONS_FILE, list); },
  markNotificationRead: (id) => { const list = readJSON(NOTIFICATIONS_FILE); const n = list.find(x => x.id === id); if (n) n.read = true; writeJSON(NOTIFICATIONS_FILE, list); },
  markAllNotificationsRead: () => { const list = readJSON(NOTIFICATIONS_FILE); list.forEach(n => n.read = true); writeJSON(NOTIFICATIONS_FILE, list); },
  exportAll: () => { const data = {}; const map = { members: MEMBERS_FILE, projects: PROJECTS_FILE, blogs: BLOGS_FILE, events: EVENTS_FILE, gallery: GALLERY_FILE, videos: VIDEO_GALLERY_FILE, news: NEWS_FILE, notices: NOTICES_FILE, publications: PUBLICATIONS_FILE, donors: DONORS_FILE, volunteers: VOLUNTEERS_FILE, testimonials: TESTIMONIALS_FILE, contacts: CONTACTS_FILE, sliders: SLIDERS_FILE, 'member-registrations': MEMBER_REG_FILE, 'donor-registrations': DONOR_REG_FILE }; for (const [k, f] of Object.entries(map)) data[k] = readJSON(f); return data; },
  importAll: (data) => { const map = { members: MEMBERS_FILE, projects: PROJECTS_FILE, blogs: BLOGS_FILE, events: EVENTS_FILE, gallery: GALLERY_FILE, videos: VIDEO_GALLERY_FILE, news: NEWS_FILE, notices: NOTICES_FILE, publications: PUBLICATIONS_FILE, donors: DONORS_FILE, volunteers: VOLUNTEERS_FILE, testimonials: TESTIMONIALS_FILE, contacts: CONTACTS_FILE, sliders: SLIDERS_FILE, 'member-registrations': MEMBER_REG_FILE, 'donor-registrations': DONOR_REG_FILE }; for (const [k, f] of Object.entries(map)) { if (Array.isArray(data[k])) writeJSON(f, data[k]); } }
};
