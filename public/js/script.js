document.addEventListener('DOMContentLoaded', () => {
  // Hero Slider
  const slides = document.querySelectorAll('.hero-slide');
  const dots = document.querySelectorAll('.hero-dot');
  const pauseBtn = document.getElementById('heroPauseBtn');
  const pauseIcon = document.getElementById('heroPauseIcon');
  let currentSlide = 0;
  let isPaused = false;
  let slideInterval;

  function goToSlide(idx) {
    slides.forEach((s, i) => s.classList.toggle('active', i === idx));
    dots.forEach((d, i) => d.classList.toggle('active', i === idx));
    currentSlide = idx;
  }

  function nextSlide() { goToSlide((currentSlide + 1) % slides.length); }

  function startSlider() {
    if (slideInterval) clearInterval(slideInterval);
    if (!isPaused) slideInterval = setInterval(nextSlide, 5000);
  }

  function togglePause() {
    isPaused = !isPaused;
    if (pauseIcon) pauseIcon.className = isPaused ? 'fas fa-play' : 'fas fa-pause';
    if (isPaused) { clearInterval(slideInterval); } else { startSlider(); }
  }

  if (slides.length > 1) {
    dots.forEach(d => d.addEventListener('click', () => { goToSlide(parseInt(d.dataset.slide)); startSlider(); }));
    if (pauseBtn) pauseBtn.addEventListener('click', togglePause);
    startSlider();
    document.querySelector('.hero-slider')?.addEventListener('mouseenter', () => { clearInterval(slideInterval); });
    document.querySelector('.hero-slider')?.addEventListener('mouseleave', () => { if (!isPaused) startSlider(); });
  }
  // Lightbox
  const lb = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightboxImg');
  const lbCap = document.getElementById('lightboxCaption');
  const lbCnt = document.getElementById('lightboxCounter');
  const lbClose = document.getElementById('lightboxClose');
  const lbPrev = document.getElementById('lightboxPrev');
  const lbNext = document.getElementById('lightboxNext');
  let images = [];
  let current = -1;

  if (lb) {
    function openLightbox(idx) {
      if (idx < 0 || idx >= images.length) return;
      current = idx;
      const img = images[idx];
      lbImg.src = img.src;
      lbImg.alt = img.caption || '';
      lbCap.textContent = img.caption || '';
      lbCnt.textContent = images.length > 1 ? (idx + 1) + ' / ' + images.length : '';
      if (lbPrev) lbPrev.style.display = images.length > 1 ? '' : 'none';
      if (lbNext) lbNext.style.display = images.length > 1 ? '' : 'none';
      if (lbPrev) lbPrev.disabled = idx === 0;
      if (lbNext) lbNext.disabled = idx === images.length - 1;
      lb.classList.add('show');
      document.body.style.overflow = 'hidden';
    }

    function closeLightbox() { lb.classList.remove('show'); document.body.style.overflow = ''; }
    function prevLightbox() { if (current > 0) openLightbox(current - 1); }
    function nextLightbox() { if (current < images.length - 1) openLightbox(current + 1); }

    document.querySelectorAll('[data-lightbox]').forEach(el => {
      el.addEventListener('click', (e) => {
        const group = el.dataset.lightbox || 'default';
        const siblings = document.querySelectorAll(`[data-lightbox="${group}"]`);
        images = Array.from(siblings).map(s => ({
          src: s.dataset.src || s.src || s.href,
          caption: s.dataset.caption || ''
        }));
        const idx = Array.from(siblings).indexOf(el);
        openLightbox(idx);
      });
    });

    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    if (lbPrev) lbPrev.addEventListener('click', prevLightbox);
    if (lbNext) lbNext.addEventListener('click', nextLightbox);
    if (lb) lb.addEventListener('click', (e) => { if (e.target === lb) closeLightbox(); });
    document.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('show')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') prevLightbox();
      if (e.key === 'ArrowRight') nextLightbox();
    });
  }

  // Toast auto-hide
  const toast = document.getElementById('toast');
  if (toast && toast.textContent.trim()) {
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 4000);
  }
});
