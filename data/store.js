const storeJson = require('./store-json');

// Start with JSON backend by default
let backend = 'json';
let impl = { ...storeJson };

// Will be replaced with MySQL backend if DB is available
const store = {};

// Export all functions from JSON backend initially
for (const key of Object.keys(storeJson)) {
  store[key] = (...args) => impl[key](...args);
}

// Try to initialize MySQL backend
async function initDB() {
  try {
    const db = require('./db');
    const bcrypt = require('bcryptjs');

    await db.initDB();

    // Load all data from MySQL into in-memory cache
    const cache = {
      users: [], members: [], projects: [], gallery: [], contacts: [],
      blogs: [], events: [], volunteers: [], testimonials: [], notices: [],
      news: [], publications: [], donors: [], videos: [], memberRegs: [],
      donorRegs: [], sliders: [], settings: {}, analytics: {}
    };
    const uniqueIPsByDay = new Map();

    async function loadCache() {
      const tables = {
        users: 'users', members: 'members', projects: 'projects', gallery: 'gallery',
        contacts: 'contacts', blogs: 'blogs', events: 'events', volunteers: 'volunteers',
        testimonials: 'testimonials', notices: 'notices', news: 'news',
        publications: 'publications', donors: 'donors', videos: 'video_gallery',
        memberRegs: 'member_registrations', donorRegs: 'donor_registrations', sliders: 'sliders'
      };
      for (const [key, table] of Object.entries(tables)) {
        try { const rows = await db.query(`SELECT * FROM \`${table}\` ORDER BY id`); cache[key] = rows.map(r => ({ ...r, id: parseInt(r.id) || 0 })); }
        catch { cache[key] = []; }
      }
      try { const s = await db.getRow('SELECT data FROM settings WHERE id = 1'); cache.settings = s ? JSON.parse(s.data) : {}; }
      catch { cache.settings = {}; }
      try { const a = await db.getRow('SELECT data FROM analytics WHERE id = 1'); cache.analytics = a ? JSON.parse(a.data) : { totalVisits: 0, todayVisits: 0, lastVisitDate: null, pageViews: {}, visitsByDay: [] }; }
      catch { cache.analytics = {}; }
    }

    async function seed() {
      if (!cache.users.length) {
        const hash = bcrypt.hashSync('admin123', 10);
        const id = await db.insert('users', { username: 'admin', password: hash, name: 'প্রশাসক', role: 'super_admin' });
        cache.users.push({ id, username: 'admin', password: hash, name: 'প্রশাসক', role: 'super_admin', createdAt: new Date().toISOString() });
      }
      if (!cache.settings.orgName) {
        const def = { orgName: 'RSYWF', orgFullName: 'Rangamati Social Youth Welfare Foundation', tagline: 'সমাজের জন্য পরিবর্তন', email: 'info@rsywf.org', phone: '+৮৮০ ১৭১২৩৪৫৬৭৮', address: 'ঢাকা, বাংলাদেশ', aboutTitle: 'আমাদের সম্পর্কে', aboutText: 'আমরা একটি অলাভজনক সংগঠন...', heroTitle: 'স্বপ্ন দেখি, পরিবর্তন আনি', heroSubtitle: 'একটি উন্নত সমাজ গঠনে আমরা প্রতিশ্রুতিবদ্ধ', adminEmail: 'admin@rsywf.org', emailNotifications: true, logo: '', social: { facebook: '', youtube: '', twitter: '', instagram: '', linkedin: '' }, homepageSections: { hero: { enabled: true, order: 1 }, stats: { enabled: true, order: 2 }, about: { enabled: true, order: 3 }, projects: { enabled: true, order: 4 }, speeches: { enabled: true, order: 5 }, events: { enabled: true, order: 6 }, news: { enabled: true, order: 7 }, notices: { enabled: true, order: 8 }, cta: { enabled: true, order: 9 } }, footer: { creditText: '', showSocial: true, showContact: true }, seo: { metaDescription: '', googleAnalyticsId: '', metaKeywords: '' }, maintenance: { enabled: false, message: 'সাইটটি আপডেট করা হচ্ছে...' } };
        await db.query('INSERT INTO settings (id, data) VALUES (1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)', [JSON.stringify(def)]);
        cache.settings = def;
      }
      if (!cache.analytics.totalVisits && cache.analytics.totalVisits !== 0) {
        const def = { totalVisits: 0, todayVisits: 0, lastVisitDate: null, pageViews: {}, visitsByDay: [] };
        await db.query('INSERT INTO analytics (id, data) VALUES (1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)', [JSON.stringify(def)]);
        cache.analytics = def;
      }
    }

    await loadCache();
    await seed();

    function nextId(arr) { return arr.length ? Math.max(...arr.map(x => x.id)) + 1 : 1; }

    function id(v) { return parseInt(v) || 0; }

    function crud(table, ck) {
      return {
        getAll: () => [...cache[ck]],
        get: (i) => cache[ck].find(x => x.id === i) || null,
        add: (data) => { const i = nextId(cache[ck]); const e = { id: i, ...data, createdAt: new Date().toISOString() }; cache[ck].push(e); db.insert(table, e).catch(() => {}); return i; },
        update: (i, data) => { const idx = cache[ck].findIndex(x => x.id === i); if (idx === -1) return false; cache[ck][idx] = { ...cache[ck][idx], ...data }; db.update(table, data, 'id', i).catch(() => {}); return true; },
        delete: (i) => { cache[ck] = cache[ck].filter(x => x.id !== i); db.remove(table, 'id', i).catch(() => {}); return true; }
      };
    }

    const mc = crud('members', 'members');
    const pc = crud('projects', 'projects');
    const bc = crud('blogs', 'blogs');
    const ec = crud('events', 'events');
    const tc = crud('testimonials', 'testimonials');
    const nc = crud('notices', 'notices');
    const nwc = crud('news', 'news');
    const pbc = crud('publications', 'publications');
    const vc = crud('video_gallery', 'videos');
    const mrc = crud('member_registrations', 'memberRegs');
    const drc = crud('donor_registrations', 'donorRegs');
    const sc = crud('sliders', 'sliders');
    const gc = crud('gallery', 'gallery');

    impl = {
      getSettings: () => cache.settings,
      updateSettings: (data) => {
        const nested = ['social', 'footer', 'seo', 'homepageSections', 'maintenance'];
        for (const [key, val] of Object.entries(data)) {
          if (nested.includes(key) && typeof val === 'object' && val !== null) cache.settings[key] = { ...(cache.settings[key] || {}), ...val };
          else cache.settings[key] = val;
        }
        db.query('UPDATE settings SET data = ? WHERE id = 1', [JSON.stringify(cache.settings)]).catch(() => {});
        return cache.settings;
      },
      getSpeech: (type) => { const key = 'speech' + type.charAt(0).toUpperCase() + type.slice(1); const d = cache.settings[key] || null; if (d && typeof d.paragraphs === 'string') d.paragraphs = d.paragraphs.split('\n').filter(p => p.trim()); return d; },
      updateSpeech: (type, data) => { const key = 'speech' + type.charAt(0).toUpperCase() + type.slice(1); cache.settings[key] = { ...cache.settings[key], ...data }; db.query('UPDATE settings SET data = ? WHERE id = 1', [JSON.stringify(cache.settings)]).catch(() => {}); return cache.settings[key]; },
      getUsers: () => cache.users.map(({ password, ...u }) => u),
      getUser: (username) => cache.users.find(u => u.username === username),
      getUserById: (i) => cache.users.find(u => u.id === i),
      addUser: (data) => { const i = nextId(cache.users); cache.users.push({ id: i, ...data, createdAt: new Date().toISOString() }); db.insert('users', data).catch(() => {}); return i; },
      updateUser: (i, data) => { const idx = cache.users.findIndex(u => u.id === i); if (idx === -1) return false; cache.users[idx] = { ...cache.users[idx], ...data }; db.update('users', data, 'id', i).catch(() => {}); return true; },
      deleteUser: (i) => { cache.users = cache.users.filter(u => u.id !== i); db.remove('users', 'id', i).catch(() => {}); return true; },
      verifyUser: (username, password) => { const u = cache.users.find(u => u.username === username); if (u && bcrypt.compareSync(password, u.password)) return u; return null; },
      changePassword: (i, newPassword) => { const idx = cache.users.findIndex(u => u.id === i); if (idx === -1) return false; cache.users[idx].password = bcrypt.hashSync(newPassword, 10); db.update('users', { password: cache.users[idx].password }, 'id', i).catch(() => {}); return true; },
      getMembers: () => [...cache.members], getMember: mc.get, addMember: mc.add, updateMember: mc.update, deleteMember: mc.delete,
      getProjects: pc.getAll, getProject: pc.get, addProject: pc.add, updateProject: pc.update, deleteProject: pc.delete,
      getGallery: gc.getAll, addGallery: gc.add, updateGallery: (i, data) => { const idx = cache.gallery.findIndex(x => x.id === i); if (idx === -1) return false; cache.gallery[idx] = { ...cache.gallery[idx], ...data, updatedAt: new Date().toISOString() }; db.update('gallery', data, 'id', i).catch(() => {}); return true; }, deleteGallery: gc.delete,
      getContacts: () => [...cache.contacts],
      addContact: (data) => { const i = nextId(cache.contacts); const e = { id: i, ...data, read: 0, createdAt: new Date().toISOString() }; cache.contacts.push(e); db.insert('contacts', e).catch(() => {}); return i; },
      markContactRead: (i) => { const c = cache.contacts.find(x => x.id === i); if (!c) return false; c.read = 1; db.update('contacts', { read: 1 }, 'id', i).catch(() => {}); return true; },
      deleteContact: (i) => { cache.contacts = cache.contacts.filter(x => x.id !== i); db.remove('contacts', 'id', i).catch(() => {}); return true; },
      getBlogs: bc.getAll, getBlog: bc.get, addBlog: bc.add, updateBlog: bc.update, deleteBlog: bc.delete,
      getEvents: ec.getAll, getEvent: ec.get, addEvent: ec.add, updateEvent: ec.update, deleteEvent: ec.delete,
      getVolunteers: () => cache.volunteers.map(v => ({ ...v, status: v.status || 'pending' })),
      getVolunteer: (i) => { const v = cache.volunteers.find(x => x.id === i); return v ? { ...v, status: v.status || 'pending' } : null; },
      addVolunteer: (data) => { const i = nextId(cache.volunteers); const e = { id: i, ...data, status: 'pending', createdAt: new Date().toISOString() }; cache.volunteers.push(e); db.insert('volunteers', e).catch(() => {}); return i; },
      updateVolunteer: (i, data) => { const idx = cache.volunteers.findIndex(x => x.id === i); if (idx === -1) return false; cache.volunteers[idx] = { ...cache.volunteers[idx], ...data }; db.update('volunteers', data, 'id', i).catch(() => {}); return true; },
      deleteVolunteer: (i) => { cache.volunteers = cache.volunteers.filter(x => x.id !== i); db.remove('volunteers', 'id', i).catch(() => {}); return true; },
      getTestimonials: tc.getAll, addTestimonial: tc.add, updateTestimonial: tc.update, deleteTestimonial: tc.delete,
      getNotices: nc.getAll, getNotice: nc.get, addNotice: nc.add, updateNotice: nc.update, deleteNotice: nc.delete,
      getNews: nwc.getAll, getNewsItem: nwc.get, addNews: nwc.add, updateNews: nwc.update, deleteNews: nwc.delete,
      getPublications: pbc.getAll, addPublication: pbc.add, deletePublication: pbc.delete,
      getDonors: () => cache.donors.map(d => ({ ...d, status: d.status || 'approved' })),
      getDonor: (i) => { const d = cache.donors.find(x => x.id === i); return d ? { ...d, status: d.status || 'approved' } : null; },
      addDonor: (data) => { const i = nextId(cache.donors); const e = { id: i, ...data, status: data.status || 'approved', createdAt: new Date().toISOString() }; cache.donors.push(e); db.insert('donors', e).catch(() => {}); return i; },
      updateDonor: (i, data) => { const idx = cache.donors.findIndex(x => x.id === i); if (idx === -1) return false; cache.donors[idx] = { ...cache.donors[idx], ...data }; db.update('donors', data, 'id', i).catch(() => {}); return true; },
      deleteDonor: (i) => { cache.donors = cache.donors.filter(x => x.id !== i); db.remove('donors', 'id', i).catch(() => {}); return true; },
      getVideos: vc.getAll, addVideo: vc.add, deleteVideo: vc.delete,
      getMemberRegistrations: mrc.getAll, addMemberRegistration: mrc.add, deleteMemberRegistration: mrc.delete,
      getDonorRegistrations: drc.getAll, addDonorRegistration: drc.add, deleteDonorRegistration: drc.delete,
      getSliders: sc.getAll, getSlider: sc.get, addSlider: sc.add, updateSlider: sc.update, deleteSlider: sc.delete,
      recordVisit: (pagePath, ip) => {
        const today = new Date().toISOString().split('T')[0];
        if (cache.analytics.lastVisitDate !== today) { cache.analytics.todayVisits = 0; cache.analytics.lastVisitDate = today; }
        cache.analytics.totalVisits = (cache.analytics.totalVisits || 0) + 1;
        cache.analytics.todayVisits = (cache.analytics.todayVisits || 0) + 1;
        if (!cache.analytics.pageViews[pagePath]) cache.analytics.pageViews[pagePath] = 0;
        cache.analytics.pageViews[pagePath]++;
        let de = cache.analytics.visitsByDay.find(d => d.date === today);
        if (de) { de.count++; } else { cache.analytics.visitsByDay.push({ date: today, count: 1, uniqueCount: 0 }); de = cache.analytics.visitsByDay[cache.analytics.visitsByDay.length - 1]; }
        if (!uniqueIPsByDay.has(today)) uniqueIPsByDay.set(today, new Set());
        const tip = uniqueIPsByDay.get(today); if (ip) tip.add(ip); de.uniqueCount = tip.size;
        if (cache.analytics.visitsByDay.length > 90) cache.analytics.visitsByDay = cache.analytics.visitsByDay.slice(-90);
        db.query('UPDATE analytics SET data = ? WHERE id = 1', [JSON.stringify(cache.analytics)]).catch(() => {});
      },
      getAnalytics: () => cache.analytics,
      exportAll: () => ({ members: cache.members, projects: cache.projects, blogs: cache.blogs, events: cache.events, gallery: cache.gallery, videos: cache.videos, news: cache.news, notices: cache.notices, publications: cache.publications, donors: cache.donors, volunteers: cache.volunteers, testimonials: cache.testimonials, contacts: cache.contacts, sliders: cache.sliders, 'member-registrations': cache.memberRegs, 'donor-registrations': cache.donorRegs }),
      importAll: (data) => {
        const map = { members: 'members', projects: 'projects', blogs: 'blogs', events: 'events', gallery: 'gallery', videos: 'videos', news: 'news', notices: 'notices', publications: 'publications', donors: 'donors', volunteers: 'volunteers', testimonials: 'testimonials', contacts: 'contacts', sliders: 'sliders', 'member-registrations': 'memberRegs', 'donor-registrations': 'donorRegs' };
        const tblMap = { videos: 'video_gallery', memberRegs: 'member_registrations', donorRegs: 'donor_registrations' };
        for (const [key, ck] of Object.entries(map)) {
          if (!Array.isArray(data[key])) continue;
          cache[ck] = data[key].map(r => ({ ...r, id: id(r.id) }));
          const tbl = tblMap[ck] || key;
          db.query(`DELETE FROM \`${tbl}\``).catch(() => {});
          for (const row of data[key]) { const { id: _, ...rest } = row; db.insert(tbl, rest).catch(() => {}); }
        }
      }
    };

    // Copy new implementations to store
    for (const key of Object.keys(impl)) {
      store[key] = (...args) => impl[key](...args);
    }

    backend = 'mysql';
    console.log('✓ Using MySQL backend');
  } catch (e) {
    console.log('MySQL unavailable (' + e.message + '), using JSON files');
  }
}

store.initDB = initDB;
module.exports = store;
