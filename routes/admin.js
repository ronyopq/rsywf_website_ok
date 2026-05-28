const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const store = require('../data/store');
const img = require('../data/image');
const { generatePDF } = require('../helpers/pdf');
const QRCode = require('qrcode');

const crypto = require('crypto');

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

const uploadMembers = createUpload('members');
const uploadProjects = createUpload('projects');
const uploadGallery = createUpload('gallery');
const uploadBlogs = createUpload('blogs');
const uploadTestimonials = createUpload('testimonials');
const uploadNotices = createUpload('notices');
const uploadNews = createUpload('news');
const uploadPublications = createUpload('publications');
const uploadDonors = createUpload('donors');
const uploadSpeech = createUpload('speech');
const uploadVolunteers = createUpload('volunteers');

function optimizeUpload(req, res, next) {
  if (req.file) {
    img.optimize(req.file.path).catch(() => {}).finally(() => next());
  } else {
    next();
  }
}

function requireAuth(req, res, next) {
  if (!req.session.user) return res.redirect('/admin/login');
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.user) return res.redirect('/admin/login');
    if (!roles.includes(req.session.user.role)) {
      return res.status(403).render('admin/error', { message: 'এই পৃষ্ঠায় অ্যাক্সেস নেই' });
    }
    next();
  };
}

// Method override middleware (must be before routes)
router.use(express.urlencoded({ extended: true }));
router.use((req, res, next) => {
  if (req.body && req.body._method) {
    req.method = req.body._method.toUpperCase();
  }
  next();
});

// Login routes
router.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/admin/dashboard');
  const settings = store.getSettings();
  res.render('admin/login', { toastMsg: null, toastType: null, settings });
});

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = store.verifyUser(username, password);
  if (user) {
    req.session.user = { ...user, role: user.role || 'super_admin' };
    return res.redirect('/admin/dashboard');
  }
  const settings = store.getSettings();
  res.render('admin/login', { toastMsg: 'ভুল ইউজারনেম বা পাসওয়ার্ড!', toastType: 'error', settings });
});

router.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/admin/login');
});

// Users management (super_admin only)
router.get('/users', requireRole('super_admin'), (req, res) => {
  const users = store.getUsers();
  res.render('admin/users', { users, currentUserId: req.session.user.id, toastMsg: req.query.toast || null });
});

router.post('/users/create', requireRole('super_admin'), (req, res) => {
  const { username, name, password, role } = req.body;
  const existing = store.getUsers().find(u => u.username === username);
  if (existing) return res.redirect('/admin/users?toast=' + encodeURIComponent('ইউজারনেম ইতিমধ্যে আছে!'));
  if (!password) return res.redirect('/admin/users?toast=' + encodeURIComponent('পাসওয়ার্ড দিন!'));
  const hash = bcrypt.hashSync(password, 10);
  store.addUser({ username, name, password: hash, role: role || 'editor' });
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'ইউজার', `${name || username} তৈরি করা হয়েছে`);
  res.redirect('/admin/users?toast=' + encodeURIComponent('ইউজার তৈরি হয়েছে!'));
});

router.post('/users/edit/:id', requireRole('super_admin'), (req, res) => {
  const id = parseInt(req.params.id);
  const { username, name, password, role } = req.body;
  const data = { username, name, role: role || 'editor' };
  if (password) data.password = bcrypt.hashSync(password, 10);
  store.updateUser(id, data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'update', 'ইউজার', `${data.name || data.username || id} হালনাগাদ করা হয়েছে`);
  res.redirect('/admin/users?toast=' + encodeURIComponent('ইউজার হালনাগাদ হয়েছে!'));
});

router.post('/users/delete/:id', requireRole('super_admin'), (req, res) => {
  const id = parseInt(req.params.id);
  if (id === req.session.user.id) return res.redirect('/admin/users?toast=' + encodeURIComponent('নিজেকে মুছতে পারবেন না!'));
  store.deleteUser(id);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'ইউজার', `ইউজার #${id} মুছে ফেলা হয়েছে`);
  res.redirect('/admin/users?toast=' + encodeURIComponent('ইউজার মুছে ফেলা হয়েছে!'));
});

// Dashboard
router.get('/search', requireRole('super_admin', 'editor', 'moderator'), (req, res) => {
  const query = (req.query.q || '').toLowerCase();
  if (!query) return res.json([]);

  const results = [];
  
  // Search Members
  store.getMembers().filter(m => m.name.toLowerCase().includes(query) || m.phone.includes(query)).forEach(m => {
    results.push({ type: 'Member', title: m.name, desc: m.phone, link: '/admin/members?search=' + encodeURIComponent(m.name) });
  });

  // Search Volunteers
  store.getVolunteers().filter(v => v.name.toLowerCase().includes(query) || v.phone.includes(query)).forEach(v => {
    results.push({ type: 'Volunteer', title: v.name, desc: v.phone, link: '/admin/volunteers?search=' + encodeURIComponent(v.name) });
  });

  // Search Blogs
  store.getBlogs().filter(b => b.title.toLowerCase().includes(query)).forEach(b => {
    results.push({ type: 'Blog', title: b.title, desc: 'Blog Post', link: '/admin/blogs?search=' + encodeURIComponent(b.title) });
  });

  // Search News
  store.getNews().filter(n => n.title.toLowerCase().includes(query)).forEach(n => {
    results.push({ type: 'News', title: n.title, desc: 'News Article', link: '/admin/news?search=' + encodeURIComponent(n.title) });
  });

  // Search Projects
  store.getProjects().filter(p => p.title.toLowerCase().includes(query)).forEach(p => {
    results.push({ type: 'Project', title: p.title, desc: 'Project', link: '/admin/projects?search=' + encodeURIComponent(p.title) });
  });

  // Search Donors
  store.getDonors().filter(d => d.name.toLowerCase().includes(query) || d.bloodGroup.toLowerCase() === query).forEach(d => {
    results.push({ type: 'Blood Donor', title: d.name, desc: `Group: ${d.bloodGroup}`, link: '/admin/donors?search=' + encodeURIComponent(d.name) });
  });

  res.json(results.slice(0, 10)); // return top 10 matches
});

router.get('/dashboard', requireRole('super_admin', 'editor', 'moderator'), (req, res) => {
  const memberCount = store.getMembers().length;
  const projectCount = store.getProjects().length;
  const galleryCount = store.getGallery().length;
  const blogCount = store.getBlogs().length;
  const eventCount = store.getEvents().length;
  const allVols = store.getVolunteers();
  const volunteerCount = allVols.length;
  const pendingVolunteers = allVols.filter(v => v.status !== 'approved' && v.status !== 'active').length;
  const testimonialCount = store.getTestimonials().length;
  
  const contacts = store.getContacts();
  const unread = contacts.filter(c => !c.read).length;
  
  const noticeCount = store.getNotices().length;
  const newsCount = store.getNews().length;
  const donorCount = store.getDonors().length;
  const donorRegCount = store.getDonorRegistrations().length;
  const videoCount = store.getVideos().length;
  const memberRegCount = store.getMemberRegistrations().length;

  // Analytics
  const analytics = store.getAnalytics();
  const totalPageViews = Object.values(analytics.pageViews || {}).reduce((a, b) => a + b, 0);
  const topPages = Object.entries(analytics.pageViews || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([path, count]) => ({ path, count }));

  // Recent Activities
  const recentContacts = contacts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
  const recentVolunteers = store.getVolunteers().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);

  res.render('admin/dashboard', { 
    memberCount, projectCount, galleryCount, blogCount, eventCount, volunteerCount, pendingVolunteers, testimonialCount, 
    unread, noticeCount, newsCount, donorCount, donorRegCount, videoCount, memberRegCount, 
    recentContacts, recentVolunteers,
    analytics, totalPageViews, topPages,
    toastMsg: null 
  });
});


router.get('/reports', requireRole('super_admin', 'editor', 'moderator'), (req, res) => {
  res.render('admin/reports', { pageTitle: 'রিপোর্ট ও এক্সপোর্ট', toastMsg: null });
});

const XLSX = require('xlsx');

router.get('/export/:type', requireRole('super_admin', 'editor'), (req, res) => {
  const { type } = req.params;
  let data = [];
  let filename = '';

  if (type === 'members') {
    data = store.getMembers().map(m => ({ ID: m.id, Name: m.name, Phone: m.phone, Designation: m.designation, BloodGroup: m.bloodGroup, District: m.district, 'Join Date': new Date(m.createdAt).toLocaleDateString('bn-BD') }));
    filename = 'Members_List.xlsx';
  } else if (type === 'volunteers') {
    data = store.getVolunteers().map(v => ({ ID: v.id, Name: v.name, Phone: v.phone, Profession: v.profession, BloodGroup: v.bloodGroup, Upazila: v.upazila, Status: v.status, 'Join Date': new Date(v.createdAt).toLocaleDateString('bn-BD') }));
    filename = 'Volunteers_List.xlsx';
  } else if (type === 'donors') {
    data = store.getDonors().map(d => ({ ID: d.id, Name: d.name, Phone: d.phone, BloodGroup: d.bloodGroup, Location: d.location, 'Last Donation': d.lastDonation, 'Total Donations': d.totalDonations }));
    filename = 'Blood_Donors_List.xlsx';
  } else {
    return res.redirect('/admin/dashboard');
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, "Data");
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buffer);
});

// Members - list & create
router.get('/members', requireRole('super_admin', 'editor', 'moderator'), (req, res) => {
  const members = store.getMembers();
  res.render('admin/members', { members, editMember: null, toastMsg: null });
});

router.post('/members', requireRole('super_admin', 'editor'), uploadMembers.single('image'), optimizeUpload, (req, res) => {
  const { name, role, bio, category } = req.body;
  const data = { name, role, bio, category };
  if (req.file) data.image = '/uploads/members/' + req.file.filename;
  store.addMember(data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'সদস্য', `${name} যোগ করা হয়েছে`);
  res.redirect('/admin/members');
});

// Members - edit form
router.get('/members/edit/:id', requireRole('super_admin', 'editor'), (req, res) => {
  const id = parseInt(req.params.id);
  const members = store.getMembers();
  const editMember = store.getMember(id);
  if (!editMember) return res.redirect('/admin/members');
  res.render('admin/members', { members, editMember, toastMsg: null });
});

// Members - update (POST with multipart)
router.post('/members/:id', requireRole('super_admin', 'editor'), uploadMembers.single('image'), optimizeUpload, (req, res) => {
  const id = parseInt(req.params.id);
  const { name, role, bio, category } = req.body;
  const data = { name, role, bio, category };
  if (req.file) data.image = '/uploads/members/' + req.file.filename;
  store.updateMember(id, data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'update', 'সদস্য', `${name} আপডেট করা হয়েছে`);
  res.redirect('/admin/members');
});

// Members - delete
router.delete('/members/:id', requireRole('super_admin', 'editor'), (req, res) => {
  const id = parseInt(req.params.id);
  const mem = store.getMember(id);
  store.deleteMember(id);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'সদস্য', mem ? `${mem.name} মুছে ফেলা হয়েছে` : `সদস্য #${id} মুছে ফেলা হয়েছে`);
  res.redirect('/admin/members');
});

// Projects - list & create
router.get('/projects', requireRole('super_admin', 'editor'), (req, res) => {
  const projects = store.getProjects();
  res.render('admin/projects', { projects, editProject: null, toastMsg: null });
});

router.post('/projects', requireRole('super_admin', 'editor'), uploadProjects.single('image'), optimizeUpload, (req, res) => {
  const { title, description, details, location, status } = req.body;
  const data = { title, description, details, location, status: status || 'active' };
  if (req.file) data.image = '/uploads/projects/' + req.file.filename;
  store.addProject(data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'প্রকল্প', 'প্রকল্প যোগ করা হয়েছে');
  res.redirect('/admin/projects');
});

router.get('/projects/edit/:id', requireRole('super_admin', 'editor'), (req, res) => {
  const id = parseInt(req.params.id);
  const projects = store.getProjects();
  const editProject = store.getProject(id);
  if (!editProject) return res.redirect('/admin/projects');
  res.render('admin/projects', { projects, editProject, toastMsg: null });
});

router.post('/projects/:id', requireRole('super_admin', 'editor'), uploadProjects.single('image'), optimizeUpload, (req, res) => {
  const id = parseInt(req.params.id);
  const { title, description, details, location, status } = req.body;
  const data = { title, description, details, location, status: status || 'active' };
  if (req.file) data.image = '/uploads/projects/' + req.file.filename;
  store.updateProject(id, data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'update', 'প্রকল্প', `${title} আপডেট করা হয়েছে`);
  res.redirect('/admin/projects');
});

router.delete('/projects/:id', requireRole('super_admin', 'editor'), (req, res) => {
  const id = parseInt(req.params.id);
  const project = store.getProject(id);
  store.deleteProject(id);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'প্রকল্প', project ? `${project.title} মুছে ফেলা হয়েছে` : `প্রকল্প #${id} মুছে ফেলা হয়েছে`);
  res.redirect('/admin/projects');
});

  // Gallery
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

  router.get('/gallery', requireRole('super_admin', 'editor'), (req, res) => {
    let gallery = store.getGallery().map(normalizeGalleryItem);
    const { search, project, year, category, status, featured } = req.query;

    if (search) {
      const q = search.toLowerCase();
      gallery = gallery.filter(g => (g.title + ' ' + g.caption + ' ' + g.description).toLowerCase().includes(q));
    }
    if (project) gallery = gallery.filter(g => String(g.project_id) === project);
    if (year) gallery = gallery.filter(g => String(g.year) === year);
    if (category) gallery = gallery.filter(g => g.category === category);
    if (status) gallery = gallery.filter(g => g.status === status);
    if (featured) gallery = gallery.filter(g => g.featured === true);

    // Sort newest first
    gallery.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 12;
    const toastMsg = req.query.toast || null;
    const total = gallery.length;
    const totalPages = Math.ceil(total / limit);
    const startIndex = (page - 1) * limit;
    const paginatedGallery = gallery.slice(startIndex, startIndex + limit);

    const projects = store.getProjects();
    const years = [...new Set(gallery.map(g => g.year).filter(Boolean))].sort((a, b) => b - a);
    const categories = [...new Set(gallery.map(g => g.category).filter(Boolean))].sort();

    const statusCounts = {
      total: store.getGallery().length,
      published: store.getGallery().filter(g => (g.status || 'published') === 'published').length,
      draft: store.getGallery().filter(g => g.status === 'draft').length,
      archived: store.getGallery().filter(g => g.status === 'archived').length,
      featured: store.getGallery().filter(g => g.featured === true).length
    };

    res.render('admin/gallery', { 
      gallery: paginatedGallery, 
      total, totalPages, currentPage: page,
      search, projects, years, categories, statusCounts,
      toastMsg, query: req.query,
      user: req.session.user 
    });
  });

  router.post('/gallery', requireRole('super_admin', 'editor'), uploadGallery.fields([{ name: 'image', maxCount: 1 }, { name: 'images', maxCount: 20 }]), (req, res) => {
    const { caption, title, project_id, category, year, status, featured } = req.body;
    const files = (req.files['image'] || []).concat(req.files['images'] || []);
    if (!files.length) return res.redirect('/admin/gallery?toast=' + encodeURIComponent('কোনো ছবি নির্বাচন করা হয়নি!'));
    let uploaded = 0;
    const optimizeAll = files.map(f => {
      return img.optimize(f.path).then(() => {
        store.addGallery({ 
          image: '/uploads/gallery/' + f.filename, 
          caption: caption || '', 
          title: title || '',
          project_id: project_id ? parseInt(project_id) : null,
          category: category || 'other',
          year: year ? parseInt(year) : new Date().getFullYear(),
          status: status || 'published',
          featured: featured === 'on'
        });
        uploaded++;
      }).catch(() => {});
    });
    Promise.all(optimizeAll).then(() => {
      store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'গ্যালারি', `${uploaded} টি ছবি যোগ করা হয়েছে`);
      res.redirect('/admin/gallery?toast=' + encodeURIComponent(uploaded + ' টি ছবি আপলোড হয়েছে'));
    });
  });

  router.post('/gallery/edit/:id', requireRole('super_admin', 'editor'), (req, res) => {
    const id = parseInt(req.params.id);
    const { title, caption, description, project_id, category, year, status, featured, location, photographer, tags, alt_text, sort_order } = req.body;
    const data = {};
    if (title !== undefined) data.title = title;
    if (caption !== undefined) data.caption = caption;
    if (description !== undefined) data.description = description;
    if (project_id !== undefined) data.project_id = project_id ? parseInt(project_id) : null;
    if (category !== undefined) data.category = category;
    if (year !== undefined) data.year = year ? parseInt(year) : null;
    if (status !== undefined) data.status = status;
    if (featured !== undefined) data.featured = featured === 'on' || featured === true;
    if (location !== undefined) data.location = location;
    if (photographer !== undefined) data.photographer = photographer;
    if (tags !== undefined) data.tags = tags;
    if (alt_text !== undefined) data.alt_text = alt_text;
    if (sort_order !== undefined) data.sort_order = parseInt(sort_order) || 0;

    store.updateGallery(id, data);
    store.addActivity(req.session.user?.name || 'প্রশাসক', 'update', 'গ্যালারি', `গ্যালারি #${id} আপডেট করা হয়েছে`);
    res.redirect('/admin/gallery?toast=' + encodeURIComponent('ছবি হালনাগাদ করা হয়েছে!'));
  });

  router.post('/gallery/:id/publish', requireRole('super_admin', 'editor'), (req, res) => {
    store.updateGallery(parseInt(req.params.id), { status: 'published' });
    res.redirect('/admin/gallery?toast=ছবি প্রকাশিত হয়েছে');
  });

  router.post('/gallery/:id/unpublish', requireRole('super_admin', 'editor'), (req, res) => {
    store.updateGallery(parseInt(req.params.id), { status: 'draft' });
    res.redirect('/admin/gallery?toast=ছবি খসড়া করা হয়েছে');
  });

  router.post('/gallery/:id/archive', requireRole('super_admin', 'editor'), (req, res) => {
    store.updateGallery(parseInt(req.params.id), { status: 'archived' });
    res.redirect('/admin/gallery?toast=ছবি আর্কাইভ করা হয়েছে');
  });

  router.post('/gallery/:id/feature', requireRole('super_admin', 'editor'), (req, res) => {
    store.updateGallery(parseInt(req.params.id), { featured: true });
    res.redirect('/admin/gallery?toast=ছবি ফিচার্ড করা হয়েছে');
  });

  router.post('/gallery/:id/unfeature', requireRole('super_admin', 'editor'), (req, res) => {
    store.updateGallery(parseInt(req.params.id), { featured: false });
    res.redirect('/admin/gallery?toast=ছবির ফিচার্ড সরানো হয়েছে');
  });

  router.post('/gallery/bulk-action', requireRole('super_admin', 'editor'), (req, res) => {
    const { action, ids, bulk_category, bulk_project, bulk_year } = req.body;
    const idArr = Array.isArray(ids) ? ids.map(parseInt) : [];
    if (!idArr.length) return res.redirect('/admin/gallery?toast=' + encodeURIComponent('কোনো ছবি নির্বাচন করা হয়নি!'));

    if (action === 'publish') idArr.forEach(id => store.updateGallery(id, { status: 'published' }));
    else if (action === 'unpublish') idArr.forEach(id => store.updateGallery(id, { status: 'draft' }));
    else if (action === 'archive') idArr.forEach(id => store.updateGallery(id, { status: 'archived' }));
    else if (action === 'delete') {
      if (req.session.user.role === 'super_admin') idArr.forEach(id => store.deleteGallery(id));
      else return res.redirect('/admin/gallery?toast=' + encodeURIComponent('শুধুমাত্র সুপার অ্যাডমিন স্থায়ীভাবে মুছতে পারেন!'));
    }
    else if (action === 'assign_category' && bulk_category) idArr.forEach(id => store.updateGallery(id, { category: bulk_category }));
    else if (action === 'assign_project' && bulk_project) idArr.forEach(id => store.updateGallery(id, { project_id: parseInt(bulk_project) }));
    else if (action === 'change_year' && bulk_year) idArr.forEach(id => store.updateGallery(id, { year: parseInt(bulk_year) }));

    res.redirect('/admin/gallery?toast=' + encodeURIComponent(idArr.length + ' টি ছবিতে action প্রয়োগ করা হয়েছে'));
  });

  router.post('/gallery/delete-multiple', requireRole('super_admin', 'editor'), (req, res) => {
    const ids = req.body.ids;
    if (Array.isArray(ids)) {
      ids.forEach(id => store.deleteGallery(parseInt(id)));
    }
    res.redirect('/admin/gallery?toast=' + encodeURIComponent(ids.length + ' টি ছবি মুছে ফেলা হয়েছে'));
  });

  router.delete('/gallery/:id', requireRole('super_admin', 'editor'), (req, res) => {
    const id = parseInt(req.params.id);
    const galleryItem = store.getGallery().find(g => g.id === id);
    if (req.session.user.role === 'super_admin') {
      store.deleteGallery(id);
      store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'গ্যালারি', galleryItem ? `${galleryItem.title || galleryItem.caption || 'ছবি'} মুছে ফেলা হয়েছে` : `গ্যালারি #${id} মুছে ফেলা হয়েছে`);
      res.redirect('/admin/gallery?toast=ছবি স্থায়ীভাবে মুছে ফেলা হয়েছে');
    } else {
      store.updateGallery(id, { status: 'archived' });
      store.addActivity(req.session.user?.name || 'প্রশাসক', 'archive', 'গ্যালারি', galleryItem ? `${galleryItem.title || galleryItem.caption || 'ছবি'} আর্কাইভ করা হয়েছে` : `গ্যালারি #${id} আর্কাইভ করা হয়েছে`);
      res.redirect('/admin/gallery?toast=ছবি আর্কাইভ করা হয়েছে');
    }
  });

// Contacts
router.get('/contacts', requireRole('super_admin', 'editor', 'moderator'), (req, res) => {
  const contacts = store.getContacts();
  const unread = contacts.filter(c => !c.read).length;
  res.render('admin/contacts', { contacts, unread, toastMsg: null });
});

router.post('/contacts/:id/read', requireRole('super_admin', 'editor', 'moderator'), (req, res) => {
  const id = parseInt(req.params.id);
  store.markContactRead(id);
  res.redirect('/admin/contacts');
});

router.delete('/contacts/:id', requireRole('super_admin', 'editor', 'moderator'), (req, res) => {
  const id = parseInt(req.params.id);
  store.deleteContact(id);
  res.redirect('/admin/contacts');
});

// Settings
router.get('/settings', requireRole('super_admin', 'editor'), (req, res) => {
  const settings = store.getSettings();
  const toastMsg = req.query.toast || null;
  const activeTab = req.query.tab || 'general';
  res.render('admin/settings', { settings, toastMsg, activeTab });
});

router.post('/settings', requireRole('super_admin', 'editor'), (req, res) => {
  const tab = req.query.tab || 'general';
  const isOn = (v) => Array.isArray(v) ? v.includes('on') : v === 'on';
  const data = {};

  // Only include fields from the submitted tab to avoid overwriting other tabs' data
  if (tab === 'general') {
    data.orgName = req.body.orgName;
    data.orgFullName = req.body.orgFullName;
    data.tagline = req.body.tagline;
    data.email = req.body.email;
    data.phone = req.body.phone;
    data.address = req.body.address;
    data.heroTitle = req.body.heroTitle;
    data.heroSubtitle = req.body.heroSubtitle;
    data.aboutTitle = req.body.aboutTitle;
    data.aboutText = req.body.aboutText;
    data.adminEmail = req.body.adminEmail;
    data.emailNotifications = isOn(req.body.emailNotifications);
    Object.keys(data).forEach(k => data[k] === undefined && delete data[k]);
  }

  // Social
  if (req.body.facebook !== undefined) data.social = {
    facebook: req.body.facebook, youtube: req.body.youtube,
    twitter: req.body.twitter, instagram: req.body.instagram, linkedin: req.body.linkedin
  };

  // Homepage sections
  if (req.body.homepageSections) {
    const hs = {};
    for (const [key, val] of Object.entries(req.body.homepageSections)) {
      hs[key] = { enabled: isOn(val.enabled), order: parseInt(val.order) || 0 };
    }
    if (Object.keys(hs).length) data.homepageSections = hs;
  }

  // Footer
  if (req.body.footerCredit !== undefined) data.footer = {
    creditText: req.body.footerCredit, showSocial: isOn(req.body.footerShowSocial),
    showContact: isOn(req.body.footerShowContact)
  };

  // SEO
  if (req.body.metaDescription !== undefined) data.seo = {
    metaDescription: req.body.metaDescription, googleAnalyticsId: req.body.googleAnalyticsId,
    metaKeywords: req.body.metaKeywords
  };

  // Maintenance
  if (req.body.maintenanceMessage !== undefined) data.maintenance = {
    enabled: isOn(req.body.maintenanceEnabled), message: req.body.maintenanceMessage
  };

  store.updateSettings(data);
  const settings = store.getSettings();
  res.redirect('/admin/settings?tab=' + tab + '&toast=' + encodeURIComponent('সেটিংস হালনাগাদ করা হয়েছে!'));
});

const uploadLogo = createUpload('logo');

router.post('/settings/logo', requireRole('super_admin', 'editor'), uploadLogo.single('logo'), (req, res) => {
  if (req.file) {
    store.updateSettings({ logo: '/uploads/logo/' + req.file.filename });
  }
  const settings = store.getSettings();
  res.redirect('/admin/settings?toast=' + encodeURIComponent('লোগো হালনাগাদ করা হয়েছে!'));
});

// Blog
router.get('/blogs', requireRole('super_admin', 'editor'), (req, res) => {
  const blogs = store.getBlogs().reverse();
  res.render('admin/blogs', { blogs, editBlog: null, toastMsg: null });
});

router.post('/blogs', requireRole('super_admin', 'editor'), uploadBlogs.single('image'), optimizeUpload, (req, res) => {
  const { title, content, tags } = req.body;
  const data = { title, content, tags: tags || '' };
  if (req.file) data.image = '/uploads/blogs/' + req.file.filename;
  store.addBlog(data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'ব্লগ', 'ব্লগ যোগ করা হয়েছে');
  res.redirect('/admin/blogs');
});

router.get('/blogs/edit/:id', requireRole('super_admin', 'editor'), (req, res) => {
  const id = parseInt(req.params.id);
  const blogs = store.getBlogs().reverse();
  const editBlog = store.getBlog(id);
  if (!editBlog) return res.redirect('/admin/blogs');
  res.render('admin/blogs', { blogs, editBlog, toastMsg: null });
});

router.post('/blogs/:id', requireRole('super_admin', 'editor'), uploadBlogs.single('image'), optimizeUpload, (req, res) => {
  const id = parseInt(req.params.id);
  const { title, content, tags } = req.body;
  const data = { title, content, tags: tags || '' };
  if (req.file) data.image = '/uploads/blogs/' + req.file.filename;
  store.updateBlog(id, data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'update', 'ব্লগ', `${title} আপডেট করা হয়েছে`);
  res.redirect('/admin/blogs');
});

router.delete('/blogs/:id', requireRole('super_admin', 'editor'), (req, res) => {
  const id = parseInt(req.params.id);
  const blog = store.getBlog(id);
  store.deleteBlog(id);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'ব্লগ', blog ? `${blog.title} মুছে ফেলা হয়েছে` : `ব্লগ #${id} মুছে ফেলা হয়েছে`);
  res.redirect('/admin/blogs');
});

// Events
router.get('/events', requireAuth, (req, res) => {
  const events = store.getEvents();
  res.render('admin/events', { events, editEvent: null, toastMsg: null });
});

router.post('/events', requireAuth, (req, res) => {
  const { title, description, date, time, location, type } = req.body;
  store.addEvent({ title, description, date, time, location, type: type || 'general' });
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'ইভেন্ট', 'ইভেন্ট যোগ করা হয়েছে');
  res.redirect('/admin/events');
});

router.get('/events/edit/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const events = store.getEvents();
  const editEvent = store.getEvent(id);
  if (!editEvent) return res.redirect('/admin/events');
  res.render('admin/events', { events, editEvent, toastMsg: null });
});

router.put('/events/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const data = { title: req.body.title, description: req.body.description, date: req.body.date, time: req.body.time, location: req.body.location, type: req.body.type || 'general' };
  store.updateEvent(id, data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'update', 'ইভেন্ট', `${data.title} আপডেট করা হয়েছে`);
  res.redirect('/admin/events');
});

router.delete('/events/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const event = store.getEvent(id);
  store.deleteEvent(id);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'ইভেন্ট', event ? `${event.title} মুছে ফেলা হয়েছে` : `ইভেন্ট #${id} মুছে ফেলা হয়েছে`);
  res.redirect('/admin/events');
});

// Volunteer Registrations
router.get('/volunteers', requireAuth, (req, res) => {
  let volunteers = store.getVolunteers();
  const { status, search, fromDate, toDate, gender, blood_group, volunteer_id } = req.query;

  if (status) volunteers = volunteers.filter(v => v.status === status);
  if (search) {
    const q = search.toLowerCase();
    volunteers = volunteers.filter(v =>
      (v.name && v.name.toLowerCase().includes(q)) ||
      (v.mobile && v.mobile.includes(q)) ||
      (v.application_id && v.application_id.toLowerCase().includes(q)) ||
      (v.volunteer_id && v.volunteer_id.toLowerCase().includes(q))
    );
  }
  if (fromDate) volunteers = volunteers.filter(v => new Date(v.createdAt) >= new Date(fromDate));
  if (toDate) volunteers = volunteers.filter(v => new Date(v.createdAt) <= new Date(toDate + 'T23:59:59'));
  if (gender) volunteers = volunteers.filter(v => v.gender === gender);
  if (blood_group) volunteers = volunteers.filter(v => v.blood_group === blood_group);
  if (volunteer_id) volunteers = volunteers.filter(v => v.volunteer_id && v.volunteer_id.toLowerCase().includes(volunteer_id.toLowerCase()));

  res.render('admin/volunteers', { volunteers: volunteers.reverse(), toastMsg: null, query: req.query });
});

// Volunteer Detail / Approve / Reject
router.get('/volunteers/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const volunteer = store.getVolunteer(id);
  if (!volunteer) return res.redirect('/admin/volunteers');
  const allVolunteers = store.getVolunteers();
  res.render('admin/volunteer-detail', { volunteer, allVolunteers, toastMsg: req.query.toast || null });
});

// Volunteer Edit
router.get('/volunteers/:id/edit', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const volunteer = store.getVolunteer(id);
  if (!volunteer) return res.redirect('/admin/volunteers');
  res.render('admin/volunteer-edit', { volunteer, toastMsg: null });
});

router.post('/volunteers/:id/edit', requireAuth, uploadVolunteers.single('photo'), optimizeUpload, (req, res) => {
  const id = parseInt(req.params.id);
  const volunteer = store.getVolunteer(id);
  if (!volunteer) return res.redirect('/admin/volunteers');

  const { name, father_name, mother_name, date_of_birth, gender, blood_group, nid_or_birth_certificate, mobile, email, present_address, permanent_address, education, occupation, skills, interested_work_area, emergency_contact_name, emergency_contact_mobile, volunteer_id, approval_date, joining_date, admin_note, status } = req.body;

  if (!name || !name.trim()) {
    return res.render('admin/volunteer-edit', { volunteer, toastMsg: 'নাম আবশ্যক', toastType: 'error' });
  }
  if (!mobile || !mobile.trim()) {
    return res.render('admin/volunteer-edit', { volunteer, toastMsg: 'মোবাইল নম্বর আবশ্যক', toastType: 'error' });
  }

  // Check volunteer_id uniqueness if changed
  if (volunteer_id && volunteer_id.trim()) {
    const existing = store.getVolunteers().find(v => v.volunteer_id === volunteer_id.trim() && v.id !== id);
    if (existing) {
      return res.render('admin/volunteer-edit', { volunteer, toastMsg: `ভলেন্টিয়া আইডি "${volunteer_id.trim()}" ইতিমধ্যে ব্যবহার হচ্ছে!`, toastType: 'error' });
    }
  }

  const updateData = {
    name: name.trim(),
    father_name: father_name || '',
    mother_name: mother_name || '',
    date_of_birth: date_of_birth || '',
    gender: gender || '',
    blood_group: blood_group || '',
    nid_or_birth_certificate: nid_or_birth_certificate || '',
    mobile: mobile.trim(),
    email: email ? email.trim() : '',
    present_address: present_address || '',
    permanent_address: permanent_address || '',
    education: education || '',
    occupation: occupation || '',
    skills: skills || '',
    interested_work_area: interested_work_area || '',
    emergency_contact_name: emergency_contact_name || '',
    emergency_contact_mobile: emergency_contact_mobile || '',
    volunteer_id: volunteer_id ? volunteer_id.trim() : (volunteer.volunteer_id || ''),
    approval_date: approval_date || (volunteer.approval_date || ''),
    joining_date: joining_date || (volunteer.joining_date || ''),
    admin_note: admin_note || '',
    status: status || volunteer.status || 'pending',
    updated_at: new Date().toISOString()
  };

  if (req.file) {
    updateData.photo = '/uploads/volunteers/' + req.file.filename;
  }

  store.updateVolunteer(id, updateData);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'update', 'স্বেচ্ছাসেবক', `${updateData.name} হালনাগাদ করা হয়েছে`);
  res.redirect('/admin/volunteers/' + id + '?toast=' + encodeURIComponent('স্বেচ্ছাসেবকের তথ্য হালনাগাদ করা হয়েছে!'));
});

router.post('/volunteers/:id/approve', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const { volunteer_id, approval_date, joining_date, admin_note } = req.body;
  const volunteer = store.getVolunteer(id);
  if (!volunteer) return res.redirect('/admin/volunteers');

  if (!volunteer_id || !volunteer_id.trim()) {
    return res.render('admin/volunteer-detail', { volunteer, allVolunteers: store.getVolunteers(), toastMsg: 'ভলেন্টিয়া আইডি আবশ্যক', toastType: 'error' });
  }
  if (!approval_date) {
    return res.render('admin/volunteer-detail', { volunteer, allVolunteers: store.getVolunteers(), toastMsg: 'অনুমোদনের তারিখ আবশ্যক', toastType: 'error' });
  }
  // Check volunteer_id uniqueness
  const existing = store.getVolunteers().find(v => v.volunteer_id === volunteer_id.trim() && v.id !== id);
  if (existing) {
    return res.render('admin/volunteer-detail', { volunteer, allVolunteers: store.getVolunteers(), toastMsg: `ভলেন্টিয়া আইডি "${volunteer_id.trim()}" ইতিমধ্যে ব্যবহার হচ্ছে!`, toastType: 'error' });
  }

  store.updateVolunteer(id, {
    status: 'approved',
    volunteer_id: volunteer_id.trim(),
    approval_date: approval_date,
    joining_date: joining_date || approval_date,
    approved_by: req.session.user ? req.session.user.name || req.session.user.username : 'admin',
    admin_note: admin_note || '',
    updated_at: new Date().toISOString()
  });
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'approve', 'স্বেচ্ছাসেবক', `${volunteer.name || volunteer.application_id || 'স্বেচ্ছাসেবক'} অনুমোদিত হয়েছে`);
  res.redirect('/admin/volunteers?toast=' + encodeURIComponent('স্বেচ্ছাসেবক অনুমোদিত হয়েছে!'));
});

router.post('/volunteers/:id/reject', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const { admin_note } = req.body;
  const volunteer = store.getVolunteer(id);
  if (!volunteer) return res.redirect('/admin/volunteers');

  store.updateVolunteer(id, {
    status: 'rejected',
    rejected_by: req.session.user ? req.session.user.name || req.session.user.username : 'admin',
    admin_note: admin_note || '',
    updated_at: new Date().toISOString()
  });
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'reject', 'স্বেচ্ছাসেবক', `${volunteer.name || volunteer.application_id || 'স্বেচ্ছাসেবক'} বাতিল করা হয়েছে`);
  res.redirect('/admin/volunteers?toast=' + encodeURIComponent('স্বেচ্ছাসেবক বাতিল করা হয়েছে!'));
});

router.delete('/volunteers/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  store.deleteVolunteer(id);
  res.redirect('/admin/volunteers');
});

// Admin Official Print / Preview
router.get('/volunteers/:id/print', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const volunteer = store.getVolunteer(id);
  if (!volunteer) return res.redirect('/admin/volunteers');
  const settings = store.getSettings();
  res.render('admin/volunteer-print', { volunteer, settings });
});

// Admin PDF Download
router.get('/volunteers/:id/pdf', requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const volunteer = store.getVolunteer(id);
  if (!volunteer) return res.redirect('/admin/volunteers');
  const settings = store.getSettings();
  try {
    const pdf = await generatePDF('admin/volunteer-print', { volunteer, settings });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="volunteer-${volunteer.application_id || volunteer.id}.pdf"`);
    res.send(pdf);
  } catch (e) {
    res.render('admin/volunteer-print', { volunteer, settings });
  }
});

// Volunteer ID Card
router.get('/volunteers/:id/id-card', requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const volunteer = store.getVolunteer(id);
  if (!volunteer) return res.redirect('/admin/volunteers');
  const settings = store.getSettings();
  const verifyUrl = `${req.protocol}://${req.get('host')}/verify/volunteer/${volunteer.volunteer_id || volunteer.application_id || id}`;
  let qrDataUrl = null;
  try {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 200, margin: 1, color: { dark: '#065f46', light: '#ffffff' } });
  } catch (e) { /* QR failed - skip */ }
  res.render('admin/volunteer-id-card', { volunteer, settings, qrDataUrl });
});

// Volunteer ID Card PDF
router.get('/volunteers/:id/id-card/pdf', requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const volunteer = store.getVolunteer(id);
  if (!volunteer) return res.redirect('/admin/volunteers');
  const settings = store.getSettings();
  const verifyUrl = `${req.protocol}://${req.get('host')}/verify/volunteer/${volunteer.volunteer_id || volunteer.application_id || id}`;
  let qrDataUrl = null;
  try {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 200, margin: 1, color: { dark: '#065f46', light: '#ffffff' } });
  } catch (e) { /* skip */ }
  try {
    const pdf = await generatePDF('admin/volunteer-id-card', { volunteer, settings, qrDataUrl });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="id-card-${volunteer.volunteer_id || volunteer.application_id || volunteer.id}.pdf"`);
    res.send(pdf);
  } catch (e) {
    res.render('admin/volunteer-id-card', { volunteer, settings, qrDataUrl });
  }
});

// Testimonials
router.get('/testimonials', requireAuth, (req, res) => {
  const testimonials = store.getTestimonials();
  res.render('admin/testimonials', { testimonials, editTestimonial: null, toastMsg: null });
});

router.post('/testimonials', requireAuth, uploadTestimonials.single('image'), optimizeUpload, (req, res) => {
  const { name, role, content } = req.body;
  const data = { name, role, content };
  if (req.file) data.image = '/uploads/testimonials/' + req.file.filename;
  store.addTestimonial(data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'টেস্টিমোনিয়াল', 'টেস্টিমোনিয়াল যোগ করা হয়েছে');
  res.redirect('/admin/testimonials');
});

router.get('/testimonials/edit/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const testimonials = store.getTestimonials();
  const editTestimonial = store.getTestimonial(id);
  if (!editTestimonial) return res.redirect('/admin/testimonials');
  res.render('admin/testimonials', { testimonials, editTestimonial, toastMsg: null });
});

router.post('/testimonials/:id', requireAuth, uploadTestimonials.single('image'), optimizeUpload, (req, res) => {
  const id = parseInt(req.params.id);
  const { name, role, content } = req.body;
  const data = { name, role, content };
  if (req.file) data.image = '/uploads/testimonials/' + req.file.filename;
  store.updateTestimonial(id, data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'update', 'টেস্টিমোনিয়াল', `${name} আপডেট করা হয়েছে`);
  res.redirect('/admin/testimonials');
});

router.delete('/testimonials/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const testimonial = store.getTestimonial(id);
  store.deleteTestimonial(id);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'টেস্টিমোনিয়াল', testimonial ? `${testimonial.name} মুছে ফেলা হয়েছে` : `টেস্টিমোনিয়াল #${id} মুছে ফেলা হয়েছে`);
  res.redirect('/admin/testimonials');
});

// Notices
router.get('/notices', requireAuth, (req, res) => {
  let notices = store.getNotices().reverse();
  const type = req.query.type || '';
  if (type) notices = notices.filter(n => n.type === type);
  res.render('admin/notices', { notices, editNotice: null, toastMsg: null, filterType: type });
});

router.post('/notices', requireAuth, uploadNotices.single('file'), (req, res) => {
  const { title, description, type, status } = req.body;
  const data = { title, description, type: type || 'notice', status: status || 'active' };
  if (req.file) data.file = '/uploads/notices/' + req.file.filename;
  store.addNotice(data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'নোটিশ', 'নোটিশ যোগ করা হয়েছে');
  const redirectType = req.body.type === 'letter' ? '?type=letter' : '';
  res.redirect('/admin/notices' + redirectType);
});

router.get('/letters', requireAuth, (req, res) => {
  let notices = store.getNotices().reverse();
  notices = notices.filter(n => n.type === 'letter');
  res.render('admin/notices', { notices, editNotice: null, toastMsg: null, filterType: 'letter' });
});

router.get('/notices/edit/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const notices = store.getNotices().reverse();
  const editNotice = store.getNotice(id);
  if (!editNotice) return res.redirect('/admin/notices');
  res.render('admin/notices', { notices, editNotice, toastMsg: null, filterType: editNotice.type === 'letter' ? 'letter' : '' });
});

router.post('/notices/:id', requireAuth, uploadNotices.single('file'), (req, res) => {
  const id = parseInt(req.params.id);
  const { title, description, type, status } = req.body;
  const data = { title, description, type: type || 'notice', status: status || 'active' };
  if (req.file) data.file = '/uploads/notices/' + req.file.filename;
  store.updateNotice(id, data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'update', 'নোটিশ', `${title} আপডেট করা হয়েছে`);
  const redirectType = type === 'letter' ? '?type=letter' : '';
  res.redirect('/admin/notices' + redirectType);
});

router.delete('/notices/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const notice = store.getNotice(id);
  store.deleteNotice(id);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'নোটিশ', notice ? `${notice.title} মুছে ফেলা হয়েছে` : `নোটিশ #${id} মুছে ফেলা হয়েছে`);
  const ref = req.headers.referer || '';
  const redirectType = ref.includes('type=letter') ? '?type=letter' : '';
  res.redirect('/admin/notices' + redirectType);
});

// News
router.get('/news', requireAuth, (req, res) => {
  const news = store.getNews().reverse();
  res.render('admin/news', { news, editNews: null, toastMsg: null });
});

router.post('/news', requireAuth, uploadNews.single('image'), optimizeUpload, (req, res) => {
  const { title, content } = req.body;
  const data = { title, content };
  if (req.file) data.image = '/uploads/news/' + req.file.filename;
  store.addNews(data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'সংবাদ', 'সংবাদ যোগ করা হয়েছে');
  res.redirect('/admin/news');
});

router.get('/news/edit/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const news = store.getNews().reverse();
  const editNews = store.getNewsItem(id);
  if (!editNews) return res.redirect('/admin/news');
  res.render('admin/news', { news, editNews, toastMsg: null });
});

router.post('/news/:id', requireAuth, uploadNews.single('image'), optimizeUpload, (req, res) => {
  const id = parseInt(req.params.id);
  const { title, content } = req.body;
  const data = { title, content };
  if (req.file) data.image = '/uploads/news/' + req.file.filename;
  store.updateNews(id, data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'update', 'সংবাদ', `${title} আপডেট করা হয়েছে`);
  res.redirect('/admin/news');
});

router.delete('/news/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const newsItem = store.getNewsItem(id);
  store.deleteNews(id);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'সংবাদ', newsItem ? `${newsItem.title} মুছে ফেলা হয়েছে` : `সংবাদ #${id} মুছে ফেলা হয়েছে`);
  res.redirect('/admin/news');
});

// Publications
router.get('/publications', requireAuth, (req, res) => {
  const publications = store.getPublications().reverse();
  res.render('admin/publications', { publications, toastMsg: null });
});

router.post('/publications', requireAuth, uploadPublications.single('file'), (req, res) => {
  const { title, description, type } = req.body;
  const data = { title, description, type: type || 'report' };
  if (req.file) data.file = '/uploads/publications/' + req.file.filename;
  store.addPublication(data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'প্রকাশনা', 'প্রকাশনা যোগ করা হয়েছে');
  res.redirect('/admin/publications');
});

router.delete('/publications/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const publication = store.getPublication(id);
  store.deletePublication(id);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'প্রকাশনা', publication ? `${publication.title} মুছে ফেলা হয়েছে` : `প্রকাশনা #${id} মুছে ফেলা হয়েছে`);
  res.redirect('/admin/publications');
});

// Donors - Unified Management (with filters like volunteers)
router.get('/donors', requireAuth, (req, res) => {
  let donors = store.getDonors();
  const toastMsg = req.query.toast || null;
  const { status, search, fromDate, toDate, gender, blood_group } = req.query;

  if (status) donors = donors.filter(v => v.status === status);
  if (search) {
    const q = search.toLowerCase();
    donors = donors.filter(v =>
      (v.name && v.name.toLowerCase().includes(q)) ||
      (v.mobile && v.mobile.includes(q)) ||
      (v.phone && v.phone.includes(q)) ||
      (v.application_id && v.application_id.toLowerCase().includes(q)) ||
      (v.donor_id && v.donor_id.toLowerCase().includes(q))
    );
  }
  if (fromDate) donors = donors.filter(v => new Date(v.createdAt) >= new Date(fromDate));
  if (toDate) donors = donors.filter(v => new Date(v.createdAt) <= new Date(toDate + 'T23:59:59'));
  if (gender) donors = donors.filter(v => v.gender === gender);
  if (blood_group) donors = donors.filter(v => (v.blood_group || v.bloodGroup) === blood_group);

  res.render('admin/donors', { donors: donors.reverse(), toastMsg, query: req.query, editDonor: null });
});

router.post('/donors', requireAuth, uploadDonors.single('image'), optimizeUpload, (req, res) => {
  const { name, bloodGroup, phone, address, lastDonate } = req.body;
  const data = { name, bloodGroup, phone, address, lastDonate };
  if (req.file) data.image = '/uploads/donors/' + req.file.filename;
  store.addDonor(data);
  res.redirect('/admin/donors?toast=নতুন রক্তদাতা যোগ করা হয়েছে');
});

router.get('/donors/edit/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const donors = store.getDonors();
  const editDonor = store.getDonor(id);
  if (!editDonor) return res.redirect('/admin/donors');
  res.render('admin/donors', { donors, editDonor, toastMsg: null, query: {} });
});

router.post('/donors/:id', requireAuth, uploadDonors.single('image'), optimizeUpload, (req, res) => {
  const id = parseInt(req.params.id);
  const { name, bloodGroup, phone, address, lastDonate } = req.body;
  const data = { name, bloodGroup, phone, address, lastDonate };
  if (req.file) data.image = '/uploads/donors/' + req.file.filename;
  store.updateDonor(id, data);
  res.redirect('/admin/donors?toast=রক্তদাতা হালনাগাদ করা হয়েছে');
});

// Admin Bulk Print (must be before :id route)
// Donor Detail / Approve / Reject
router.get('/donors/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const donor = store.getDonor(id);
  if (!donor) return res.redirect('/admin/donors');
  res.render('admin/donor-detail', { donor, toastMsg: null });
});

router.post('/donors/:id/approve', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const { donor_id, approval_date, admin_note } = req.body;
  const donor = store.getDonor(id);
  if (!donor) return res.redirect('/admin/donors');

  if (!donor_id || !donor_id.trim()) {
    return res.render('admin/donor-detail', { donor, toastMsg: 'ডোনার আইডি আবশ্যক', toastType: 'error' });
  }
  if (!approval_date) {
    return res.render('admin/donor-detail', { donor, toastMsg: 'অনুমোদনের তারিখ আবশ্যক', toastType: 'error' });
  }
  // Check donor_id uniqueness
  const existing = store.getDonors().find(v => v.donor_id === donor_id.trim() && v.id !== id);
  if (existing) {
    return res.render('admin/donor-detail', { donor, toastMsg: `ডোনার আইডি "${donor_id.trim()}" ইতিমধ্যে ব্যবহার হচ্ছে!`, toastType: 'error' });
  }

  store.updateDonor(id, {
    status: 'approved',
    donor_id: donor_id.trim(),
    approval_date: approval_date,
    approved_by: req.session.user ? req.session.user.name || req.session.user.username : 'admin',
    admin_note: admin_note || '',
    updated_at: new Date().toISOString()
  });
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'approve', 'রক্তদাতা', `${donor.name || donor.application_id || 'রক্তদাতা'} অনুমোদিত হয়েছে`);
  res.redirect('/admin/donors?toast=' + encodeURIComponent('রক্তদাতা অনুমোদিত হয়েছে!'));
});

router.post('/donors/:id/reject', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const { admin_note } = req.body;
  const donor = store.getDonor(id);
  if (!donor) return res.redirect('/admin/donors');

  store.updateDonor(id, {
    status: 'rejected',
    rejected_by: req.session.user ? req.session.user.name || req.session.user.username : 'admin',
    admin_note: admin_note || '',
    updated_at: new Date().toISOString()
  });
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'reject', 'রক্তদাতা', `${donor.name || donor.application_id || 'রক্তদাতা'} বাতিল করা হয়েছে`);
  res.redirect('/admin/donors?toast=' + encodeURIComponent('রক্তদাতা বাতিল করা হয়েছে!'));
});

router.delete('/donors/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  store.deleteDonor(id);
  res.redirect('/admin/donors?toast=রক্তদাতা মুছে ফেলা হয়েছে');
});

// Admin Official Print / Preview
router.get('/donors/:id/print', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const donor = store.getDonor(id);
  if (!donor) return res.redirect('/admin/donors');
  const settings = store.getSettings();
  res.render('admin/donor-print', { donor, settings });
});

// Admin PDF Download
router.get('/donors/:id/pdf', requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const donor = store.getDonor(id);
  if (!donor) return res.redirect('/admin/donors');
  const settings = store.getSettings();
  try {
    const pdf = await generatePDF('admin/donor-print', { donor, settings });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="donor-${donor.application_id || donor.id}.pdf"`);
    res.send(pdf);
  } catch (e) {
    res.render('admin/donor-print', { donor, settings });
  }
});

// Video Gallery
router.get('/videos', requireAuth, (req, res) => {
  const videos = store.getVideos().reverse();
  res.render('admin/videos', { videos, toastMsg: null });
});

router.post('/videos', requireAuth, (req, res) => {
  const { title, url, caption } = req.body;
  store.addVideo({ title, url, caption });
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'ভিডিও', 'ভিডিও যোগ করা হয়েছে');
  res.redirect('/admin/videos');
});

router.delete('/videos/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const video = store.getVideo(id);
  store.deleteVideo(id);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'ভিডিও', video ? `${video.title} মুছে ফেলা হয়েছে` : `ভিডিও #${id} মুছে ফেলা হয়েছে`);
  res.redirect('/admin/videos');
});

// Speech (bani)
router.get('/speech', requireAuth, (req, res) => {
  const settings = store.getSettings();
  const speeches = {};
  ['president', 'founder', 'secretary'].forEach(type => {
    const key = 'speech' + type.charAt(0).toUpperCase() + type.slice(1);
    let s = settings[key] || { name: '', role: '', highlight: '', paragraphs: [], image: '' };
    if (typeof s.paragraphs === 'string') s.paragraphs = s.paragraphs.split('\n').filter(p => p.trim());
    if (!Array.isArray(s.paragraphs)) s.paragraphs = [];
    speeches[type] = s;
  });
  res.render('admin/speech', { speeches, toastMsg: null });
});

router.post('/speech/:type', requireAuth, uploadSpeech.single('image'), optimizeUpload, (req, res) => {
  const type = req.params.type;
  const { name, title, paragraphs } = req.body;
  const data = { name, title, paragraphs: paragraphs || '' };
  if (req.file) data.image = '/uploads/speech/' + req.file.filename;
  store.updateSpeech(type, data);
  res.redirect('/admin/speech');
});

// Change password
router.post('/change-password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = store.getUser(req.session.user.username);
  if (user && bcrypt.compareSync(currentPassword, user.password)) {
    store.changePassword(user.id, newPassword);
    const settings = store.getSettings();
    return res.render('admin/settings', { settings, toastMsg: 'পাসওয়ার্ড পরিবর্তন হয়েছে!' });
  }
  const settings = store.getSettings();
  res.render('admin/settings', { settings, toastMsg: 'বর্তমান পাসওয়ার্ড ভুল!', toastType: 'error' });
});

const uploadSliders = createUpload('sliders');

// Sliders
router.get('/sliders', requireAuth, (req, res) => {
  const sliders = store.getSliders().reverse();
  res.render('admin/sliders', { sliders, editSlider: null, toastMsg: null });
});

router.post('/sliders', requireAuth, uploadSliders.single('image'), optimizeUpload, (req, res) => {
  const { title, subtitle, link, sortOrder, active } = req.body;
  const data = { title, subtitle, link, sortOrder: parseInt(sortOrder) || 0, active: active === 'on' };
  if (req.file) data.image = '/uploads/sliders/' + req.file.filename;
  store.addSlider(data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'create', 'স্লাইডার', 'স্লাইডার যোগ করা হয়েছে');
  res.redirect('/admin/sliders');
});

router.get('/sliders/edit/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const sliders = store.getSliders().reverse();
  const editSlider = store.getSlider(id);
  if (!editSlider) return res.redirect('/admin/sliders');
  res.render('admin/sliders', { sliders, editSlider, toastMsg: null });
});

router.post('/sliders/:id', requireAuth, uploadSliders.single('image'), optimizeUpload, (req, res) => {
  const id = parseInt(req.params.id);
  const { title, subtitle, link, sortOrder, active } = req.body;
  const data = { title, subtitle, link, sortOrder: parseInt(sortOrder) || 0, active: active === 'on' };
  if (req.file) data.image = '/uploads/sliders/' + req.file.filename;
  store.updateSlider(id, data);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'update', 'স্লাইডার', `${title} আপডেট করা হয়েছে`);
  res.redirect('/admin/sliders');
});

router.delete('/sliders/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const slider = store.getSlider(id);
  store.deleteSlider(id);
  store.addActivity(req.session.user?.name || 'প্রশাসক', 'delete', 'স্লাইডার', slider ? `${slider.title} মুছে ফেলা হয়েছে` : `স্লাইডার #${id} মুছে ফেলা হয়েছে`);
  res.redirect('/admin/sliders');
});

// Backup/Export
const backupUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

router.get('/backup', requireAuth, (req, res) => {
  res.render('admin/backup', { toastMsg: null });
});

router.get('/backup/export', requireAuth, (req, res) => {
  const data = store.exportAll();
  const json = JSON.stringify(data, null, 2);
  res.setHeader('Content-Disposition', 'attachment; filename="rsywf-backup.json"');
  res.setHeader('Content-Type', 'application/json');
  res.send(json);
});

router.post('/backup/import', requireAuth, backupUpload.single('file'), (req, res) => {
  if (!req.file) {
    return res.render('admin/backup', { toastMsg: 'দয়া করে একটি JSON ফাইল নির্বাচন করুন!', toastType: 'error' });
  }
  try {
    const data = JSON.parse(req.file.buffer.toString('utf-8'));
    const validKeys = ['members', 'projects', 'blogs', 'events', 'gallery', 'videos', 'news', 'notices', 'publications', 'donors', 'volunteers', 'testimonials', 'contacts', 'sliders', 'member-registrations', 'donor-registrations'];
    const hasValidData = validKeys.some(key => Array.isArray(data[key]));
    if (!hasValidData) {
      return res.render('admin/backup', { toastMsg: 'অবৈধ JSON ফরম্যাট! সঠিক ব্যাকআপ ফাইল নির্বাচন করুন।', toastType: 'error' });
    }
    store.importAll(data);
    res.render('admin/backup', { toastMsg: 'ব্যাকআপ সফলভাবে পুনরুদ্ধার করা হয়েছে!', toastType: 'success' });
  } catch (e) {
    res.render('admin/backup', { toastMsg: 'JSON ফাইল পড়তে সমস্যা হয়েছে। দয়া করে সঠিক ফাইল নির্বাচন করুন।', toastType: 'error' });
  }
});

// ========== NOTIFICATION API ==========
router.get('/api/notifications', requireAuth, (req, res) => {
  const notifications = store.getNotifications().reverse().slice(0, 20);
  const unreadCount = store.getUnreadNotificationCount();
  res.json({ count: unreadCount, notifications });
});

router.post('/api/notifications/read/:id', requireAuth, (req, res) => {
  store.markNotificationRead(parseInt(req.params.id));
  res.json({ ok: true });
});

router.post('/api/notifications/read-all', requireAuth, (req, res) => {
  store.markAllNotificationsRead();
  res.json({ ok: true });
});

// ========== ACTIVITY LOG ==========
router.get('/activity-log', requireAuth, (req, res) => {
  const activities = store.getActivities();
  const users = store.getUsers();
  const userMap = {};
  users.forEach(u => userMap[u.id] = u.name || u.username);
  res.render('admin/activity-log', { pageTitle: 'কার্যকলাপ লগ', activities, userMap, settings: store.getSettings() });
});

// ========== BULK IMPORT ==========
const importUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.get('/import', requireAuth, (req, res) => {
  res.render('admin/import', { pageTitle: 'বাল্ক ইম্পোর্ট', toastMsg: null, toastType: null, preview: null, errors: [], imported: [], duplicates: [], importType: 'members' });
});

router.post('/import/preview', requireAuth, importUpload.single('file'), (req, res) => {
  const importType = req.body.type || 'members';
  let records = [];
  let errors = [];

  if (!req.file) {
    errors.push('দয়া করে একটি ফাইল নির্বাচন করুন');
    return res.render('admin/import', { pageTitle: 'বাল্ক ইম্পোর্ট', toastMsg: null, toastType: null, preview: null, errors, imported: [], duplicates: [], importType });
  }

  const ext = path.extname(req.file.originalname).toLowerCase();

  try {
    if (ext === '.csv') {
      const text = req.file.buffer.toString('utf-8');
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      if (lines.length < 2) { errors.push('CSV ফাইলে পর্যাপ্ত তথ্য নেই'); throw null; }
      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      for (let i = 1; i < lines.length; i++) {
        const vals = lines[i].split(',').map(v => v.trim());
        const row = {};
        headers.forEach((h, idx) => row[h] = vals[idx] || '');
        row._line = i + 1;
        records.push(row);
      }
    } else if (ext === '.xlsx' || ext === '.xls') {
      const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(ws, { defval: '' });
      records = json.map((r, i) => {
        const row = {};
        Object.keys(r).forEach(k => row[k.trim().toLowerCase()] = String(r[k]).trim());
        row._line = i + 2;
        return row;
      });
    } else {
      errors.push('শুধুমাত্র CSV, XLSX বা XLS ফাইল গ্রহণযোগ্য');
    }
  } catch (e) {
    if (e) errors.push('ফাইল পড়তে সমস্যা হয়েছে: ' + e.message);
  }

  // Validate required fields
  const requiredFields = { members: ['name'], volunteers: ['name', 'mobile'], donors: ['name', 'mobile', 'blood_group'] };
  const fields = requiredFields[importType] || ['name'];
  const existing = importType === 'members' ? store.getMembers() :
                  importType === 'volunteers' ? store.getVolunteers() :
                  importType === 'donors' ? store.getDonors() : [];

  const duplicates = [];
  records = records.filter(r => {
    const missing = fields.filter(f => !r[f]);
    if (missing.length) { errors.push(`লাইন ${r._line}: ${missing.join(', ')} আবশ্যক`); return false; }
    const dup = existing.find(e => e.name === r.name && e.mobile === r.mobile);
    if (dup) { duplicates.push(r); return false; }
    return true;
  });

  res.render('admin/import', { pageTitle: 'বাল্ক ইম্পোর্ট', toastMsg: null, toastType: null, preview: records, errors, imported: [], duplicates, importType });
});

router.post('/import/confirm', requireAuth, (req, res) => {
  try {
    const importType = req.body.type || 'members';
    const rows = JSON.parse(req.body.data || '[]');
    let added = 0;

    const addFn = importType === 'members' ? store.addMember :
                  importType === 'volunteers' ? (d) => store.addVolunteer({ ...d, status: 'pending' }) :
                  importType === 'donors' ? (d) => store.addDonor({ ...d, status: 'approved' }) : null;

    if (!addFn) return res.render('admin/import', { pageTitle: 'বাল্ক ইম্পোর্ট', toastMsg: 'ভুল টাইপ', toastType: 'error', preview: null, errors: [], imported: [], duplicates: [], importType });

    rows.forEach(r => {
      const clean = {};
      Object.keys(r).forEach(k => { if (!k.startsWith('_')) clean[k] = r[k]; });
      delete clean._line;
      delete clean.__v;
      addFn(clean);
      added++;
    });

    const label = importType === 'members' ? 'সদস্য' : importType === 'volunteers' ? 'স্বেচ্ছাসেবক' : 'রক্তদাতা';
    store.addActivity(req.session.user?.name || 'প্রশাসক', 'import', label, `${added}টি ${label} ইম্পোর্ট করা হয়েছে`);
    store.addNotification('ইম্পোর্ট সম্পন্ন', `${added}টি ${label} ইম্পোর্ট করা হয়েছে`, `/admin/${importType}`, 'success');
    res.render('admin/import', { pageTitle: 'বাল্ক ইম্পোর্ট', toastMsg: `${added}টি ${label} সফলভাবে ইম্পোর্ট করা হয়েছে!`, toastType: 'success', preview: null, errors: [], imported: [], duplicates: [], importType });
  } catch (e) {
    res.render('admin/import', { pageTitle: 'বাল্ক ইম্পোর্ট', toastMsg: 'ইম্পোর্ট ব্যর্থ হয়েছে', toastType: 'error', preview: null, errors: [e.message], imported: [], duplicates: [], importType: req.body.type || 'members' });
  }
});

module.exports = router;
