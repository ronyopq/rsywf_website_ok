// ====== GLOBAL MOBILE SIDEBAR TOGGLE ======
function toggleMobileSidebar() {
  if (window.innerWidth >= 1024) return;
  var s = document.getElementById('sidebar');
  if (!s) return;
  var open = s.classList.contains('open');
  s.classList.toggle('open');
  document.body.style.overflow = open ? '' : 'hidden';
  var o = document.querySelector('.admin-sidebar-overlay');
  if (!o) {
    o = document.createElement('div');
    o.className = 'admin-sidebar-overlay';
    document.body.appendChild(o);
    o.onclick = toggleMobileSidebar;
  }
  o.classList.toggle('show');
}

// Admin panel enhancements - Mobile First
document.addEventListener('DOMContentLoaded', () => {

  // ====== SIDEBAR CLOSE BUTTON ======
  var closeBtn = document.getElementById('closeSidebar');
  if (closeBtn) {
    closeBtn.addEventListener('click', function() {
      if (document.querySelector('.admin-sidebar-overlay.show')) toggleMobileSidebar();
    });
  }

  // ====== OVERLAY CLICK (backup for dynamically created overlays) ======
  document.addEventListener('click', function(e) {
    if (e.target.classList.contains('admin-sidebar-overlay')) toggleMobileSidebar();
  });

  // ====== ESCAPE KEY ======
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && document.querySelector('.admin-sidebar-overlay.show')) toggleMobileSidebar();
  });

  // ====== SIDEBAR NAV ACTIVE STATE ======
  document.querySelectorAll('#sidebar nav a').forEach(function(a) {
    if (a.href === window.location.href || 
        a.href === window.location.origin + window.location.pathname ||
        window.location.pathname.startsWith(a.getAttribute('href'))) {
      a.classList.add('active');
    }
  });

  // ====== MOBILE-FIRST TABLE TO CARD VIEW ======
  function renderMobileCards() {
    const isMobile = window.innerWidth < 768;
    
    document.querySelectorAll('table.w-full').forEach(table => {
      // Skip if already processed
      if (table.dataset.mobileReady) return;
      
      const wrapper = table.closest('.overflow-hidden, .overflow-x-auto') || table.parentElement;
      if (!wrapper) return;
      
      // Make wrapper identifiable
      wrapper.classList.add('admin-table-wrapper');
      
      // Build header mapping from thead
      const headers = [];
      const thead = table.querySelector('thead');
      if (thead) {
        thead.querySelectorAll('th').forEach(th => {
          headers.push(th.textContent.trim());
        });
      }
      
      const tbody = table.querySelector('tbody');
      if (!tbody) return;
      const rows = tbody.querySelectorAll('tr');
      if (rows.length === 0) return;
      
      // Create card container (hidden by default on desktop)
      let cardContainer = wrapper.querySelector('.admin-card-list');
      if (!cardContainer) {
        cardContainer = document.createElement('div');
        cardContainer.className = 'admin-card-list';
        cardContainer.style.display = 'none';
        wrapper.appendChild(cardContainer);
      }
      
      // Build cards
      cardContainer.innerHTML = '';
      const searchInput = wrapper.closest('main')?.querySelector('.table-search') || document.querySelector('.table-search');
      const filterText = searchInput ? searchInput.value.toLowerCase() : '';
      
      rows.forEach((row, rowIndex) => {
        const cells = row.querySelectorAll('td');
        if (!cells.length) return;
        
        // Check if row matches search filter
        if (filterText && !row.textContent.toLowerCase().includes(filterText)) return;
        
        const card = document.createElement('div');
        card.className = 'admin-data-card';
        card.style.display = isMobile ? 'block' : 'none';
        
        let cardHtml = '';
        
        // Find image cell (first cell with img)
        let imgHtml = '';
        let titleText = '';
        
        cells.forEach((cell, ci) => {
          const img = cell.querySelector('img');
          if (img && ci === 0) {
            imgHtml = `<img src="${img.src}" alt="">`;
          }
        });
        
        // Find title (usually second cell or first non-image cell)
        const titleCell = cells[1] || cells[0];
        if (titleCell) {
          titleText = titleCell.textContent.trim();
        }
        
        // Card header
        cardHtml += `<div class="card-header">`;
        if (imgHtml) cardHtml += imgHtml;
        cardHtml += `<span class="card-title">${titleText || 'Item ' + (rowIndex + 1)}</span>`;
        
        // Look for badge cells (category/status)
        cells.forEach(cell => {
          const badge = cell.querySelector('.rounded-full, .px-3.py-1');
          if (badge && !cell.querySelector('a, button')) {
            cardHtml += `<span class="card-badge ${badge.className}">${badge.textContent.trim()}</span>`;
          }
        });
        cardHtml += `</div>`;
        
        // Card body rows (skip image column and header duplicates)
        let actionHtml = '';
        const actionCell = cells[cells.length - 1];
        const hasActions = actionCell && (actionCell.querySelector('a') || actionCell.querySelector('button') || actionCell.querySelector('form'));
        
        const skipCols = [];
        // Skip image col
        cells.forEach((cell, ci) => {
          if (ci === 0 && cell.querySelector('img')) { skipCols.push(ci); return; }
          // Skip action column
          if (ci === cells.length - 1 && hasActions) { skipCols.push(ci); return; }
          // Skip if it's the badge column or title column
        });
        
        // Add data rows (every cell except image and actions)
        cells.forEach((cell, ci) => {
          if (ci === 0 && cell.querySelector('img')) return;
          if (ci === cells.length - 1 && hasActions) {
            // Collect action buttons
            const links = cell.querySelectorAll('a, button');
            if (links.length) {
              actionHtml += `<div class="card-actions">`;
              links.forEach(link => {
                const href = link.href || '#';
                const icon = link.querySelector('i')?.outerHTML || '';
                const text = link.textContent.trim().replace(link.querySelector('i')?.textContent || '', '') || 'Action';
                const isForm = link.tagName === 'BUTTON' && link.closest('form');
                if (isForm) {
                  const form = link.closest('form');
                  actionHtml += `<button type="button" onclick="this.closest('form').submit()" class="${link.className}">${icon} ${text}</button>`;
                } else if (link.tagName === 'A') {
                  actionHtml += `<a href="${href}" class="${link.className}">${icon} ${text}</a>`;
                } else {
                  actionHtml += `<button class="${link.className}">${icon} ${text}</button>`;
                }
              });
              actionHtml += `</div>`;
            }
            return;
          }
          
          const label = headers[ci] || '';
          let value = cell.textContent.trim();
          // Check if cell has a badge/status indicator
          const innerBadge = cell.querySelector('.rounded-full, .px-3.py-1');
          if (innerBadge) {
            value = innerBadge.outerHTML;
          } else {
            value = `<span class="card-value">${value || '-'}</span>`;
          }
          
          if (label && value) {
            cardHtml += `<div class="card-row"><span class="card-label">${label}</span>${value}</div>`;
          }
        });
        
        // Append actions
        cardHtml += actionHtml;
        
        card.innerHTML = cardHtml;
        cardContainer.appendChild(card);
      });
      
      // Show/hide based on viewport
      cardContainer.style.display = isMobile ? 'block' : 'none';
      table.style.display = isMobile ? 'none' : '';
      
      table.dataset.mobileReady = 'true';
    });
  }
  
  // Run on load
  renderMobileCards();
  
  // Re-run on resize
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(renderMobileCards, 200);
  });

  // ====== TABLE PAGINATION & SEARCH (Client-Side) ======
  document.querySelectorAll('table.w-full').forEach(table => {
    const tbody = table.querySelector('tbody');
    if (!tbody) return;
    const rows = Array.from(tbody.querySelectorAll('tr'));
    if (rows.length === 0) return;

    const perPage = 10;
    let currentPage = 1;
    let filteredRows = [...rows];

    // Find Search Input
    const container = table.closest('main') || document.body;
    let searchInput = container.querySelector('.table-search');
    
    // Get card container for mobile
    const wrapper = table.closest('.admin-table-wrapper') || table.parentElement;
    const cardContainer = wrapper?.querySelector('.admin-card-list');

    // Create pagination container
    let paginationWrapper = table.nextElementSibling;
    if (!paginationWrapper || !paginationWrapper.classList.contains('admin-pagination')) {
      paginationWrapper = document.createElement('div');
      paginationWrapper.className = 'admin-pagination flex flex-col sm:flex-row justify-between items-center px-4 sm:px-6 py-3 sm:py-4 border-t border-gray-100 gap-3 bg-white rounded-b-2xl';
      
      const targetParent = table.parentElement.classList.contains('overflow-x-auto') || table.parentElement.classList.contains('admin-table-wrapper') 
        ? table.parentElement : table;
      targetParent.parentElement.insertBefore(paginationWrapper, targetParent.nextSibling);
    }

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const q = e.target.value.toLowerCase();
        filteredRows = rows.filter(row => row.textContent.toLowerCase().includes(q));
        currentPage = 1;
        render();
        // Also filter mobile cards
        if (cardContainer) {
          cardContainer.querySelectorAll('.admin-data-card').forEach(card => {
            card.style.display = card.textContent.toLowerCase().includes(q) ? 'block' : 'none';
          });
        }
      });
    }

    function render() {
      rows.forEach(r => r.style.display = 'none');
      const start = (currentPage - 1) * perPage;
      const end = start + perPage;
      const pageRows = filteredRows.slice(start, end);
      pageRows.forEach(r => r.style.display = '');

      const totalPages = Math.ceil(filteredRows.length / perPage);
      
      paginationWrapper.innerHTML = `
        <div class="page-info text-xs sm:text-sm text-gray-500 text-center sm:text-left">
          ${filteredRows.length === 0 
            ? 'কোনো ফলাফল নেই'
            : `দেখানো হচ্ছে <span class="font-medium text-gray-700">${start + 1}</span> 
               থেকে <span class="font-medium text-gray-700">${Math.min(end, filteredRows.length)}</span> টি 
               (মোট: <span class="font-medium text-gray-700">${filteredRows.length}</span>)`}
        </div>
        <div class="page-buttons flex items-center gap-2">
          <button class="px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm font-medium transition-all active:scale-95 ${currentPage <= 1 ? 'text-gray-300 bg-gray-50 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-100 hover:text-emerald-700 bg-white'}" ${currentPage <= 1 ? 'disabled' : ''} id="prevPage_${perPage}">
            <i class="fas fa-chevron-right sm:mr-1.5 text-xs order-1"></i>
            <span class="hidden sm:inline">পূর্ববর্তী</span>
            <span class="sm:hidden">পূর্ব</span>
          </button>
          <div class="flex items-center gap-1 px-2 sm:px-3 py-1.5 text-xs sm:text-sm font-bold text-emerald-700 bg-emerald-50 rounded-xl">
            <span class="sm:hidden">পৃ.</span>
            <span class="hidden sm:inline">পৃষ্ঠা</span>
            ${filteredRows.length === 0 ? 0 : currentPage} / ${totalPages}
          </div>
          <button class="px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm font-medium transition-all active:scale-95 ${currentPage >= totalPages || totalPages === 0 ? 'text-gray-300 bg-gray-50 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-100 hover:text-emerald-700 bg-white'}" ${currentPage >= totalPages || totalPages === 0 ? 'disabled' : ''} id="nextPage_${perPage}">
            <span class="hidden sm:inline">পরবর্তী</span>
            <span class="sm:hidden">পর</span>
            <i class="fas fa-chevron-left sm:ml-1.5 text-xs"></i>
          </button>
        </div>
      `;

      const prevBtn = paginationWrapper.querySelector('#prevPage_' + perPage);
      const nextBtn = paginationWrapper.querySelector('#nextPage_' + perPage);
      if (prevBtn) prevBtn.addEventListener('click', () => { if (currentPage > 1) { currentPage--; render(); if (cardContainer) updateCardVisibility(); } });
      if (nextBtn) nextBtn.addEventListener('click', () => { if (currentPage < totalPages) { currentPage++; render(); if (cardContainer) updateCardVisibility(); } });
    }

    // Helper to sync mobile cards with pagination
    function updateCardVisibility() {
      if (!cardContainer) return;
      const cards = cardContainer.querySelectorAll('.admin-data-card');
      const q = searchInput ? searchInput.value.toLowerCase() : '';
      let visibleCards = [];
      cards.forEach(card => {
        const matches = !q || card.textContent.toLowerCase().includes(q);
        if (matches) visibleCards.push(card);
      });
      const start = (currentPage - 1) * perPage;
      const end = start + perPage;
      visibleCards.forEach((card, i) => {
        card.style.display = (i >= start && i < end) ? 'block' : 'none';
      });
    }

    render();
  });

  // ====== TOAST NOTIFICATION (Mobile friendly) ======
  const adminToast = document.querySelector('.admin-toast');
  if (adminToast && adminToast.textContent.trim()) {
    adminToast.classList.add('show');
    setTimeout(() => adminToast.classList.remove('show'), 4000);
  }

  // ====== CONFIRM MODAL ======
  const modal = document.getElementById('confirmModal');
  const modalMsg = document.getElementById('confirmMsg');
  const modalYes = document.getElementById('confirmYes');
  const modalNo = document.getElementById('confirmNo');
  let confirmCallback = null;

  window.showConfirm = (msg, cb) => {
    if (!modal) return confirm(msg) && cb();
    modalMsg.textContent = msg;
    modal.style.display = 'flex';
    confirmCallback = cb;
  };

  if (modalYes) {
    modalYes.addEventListener('click', () => {
      if (confirmCallback) confirmCallback();
      modal.style.display = 'none';
      confirmCallback = null;
    });
  }
  if (modalNo) {
    modalNo.addEventListener('click', () => {
      modal.style.display = 'none';
      confirmCallback = null;
    });
  }
  if (modal) {
    modal.addEventListener('click', e => {
      if (e.target === modal) { modal.style.display = 'none'; confirmCallback = null; }
    });
  }

  // ====== CONFIRM MODAL (mobile-friendly) ======
  document.querySelectorAll('[data-confirm]').forEach(el => {
    function showDelConfirm(e) {
      e.preventDefault();
      var msg = el.getAttribute('data-confirm') || 'নিশ্চিত?';
      showConfirm(msg, function() {
        if (el.tagName === 'FORM') el.submit();
        else if (el.tagName === 'A') window.location = el.href;
        else { var f = el.closest('form'); if (f) f.submit(); }
      });
    }
    el.addEventListener('click', showDelConfirm);
    el.addEventListener('touchstart', showDelConfirm, {passive: false});
  });

  // ====== IMAGE PREVIEW ======
  document.querySelectorAll('.img-preview-input, input[type="file"][accept*="image"]').forEach(input => {
    input.addEventListener('change', function () {
      const preview = this.closest('.form-group')?.querySelector('.img-preview')
        || document.getElementById('imgPreview');
      if (!preview) return;
      const file = this.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = e => {
          preview.src = e.target.result;
          preview.style.display = 'block';
        };
        reader.readAsDataURL(file);
      }
    });
  });

  // ====== SIMPLE RICH TEXT (Existing) ======
  document.querySelectorAll('.richtext').forEach(textarea => {
    const wrapper = document.createElement('div');
    wrapper.className = 'richtext-wrapper';
    textarea.parentNode.insertBefore(wrapper, textarea);
    wrapper.appendChild(textarea);

    const toolbar = document.createElement('div');
    toolbar.className = 'richtext-toolbar';
    const tools = [
      { cmd: 'bold', icon: '𝐁' },
      { cmd: 'italic', icon: '𝑰' },
      { cmd: 'underline', icon: '𝐔' },
      { cmd: 'insertUnorderedList', icon: '•' },
      { cmd: 'insertOrderedList', icon: '1.' },
    ];
    tools.forEach(t => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML = t.icon;
      btn.title = t.cmd;
      btn.addEventListener('click', () => {
        const ta = wrapper.querySelector('textarea');
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const selected = ta.value.substring(start, end);
        let insert = '';
        switch (t.cmd) {
          case 'bold': insert = `**${selected}**`; break;
          case 'italic': insert = `_${selected}_`; break;
          case 'underline': insert = `<u>${selected}</u>`; break;
          case 'insertUnorderedList': insert = `\n- ${selected}`; break;
          case 'insertOrderedList': insert = `\n1. ${selected}`; break;
        }
        ta.setRangeText(insert);
        ta.focus();
      });
      toolbar.appendChild(btn);
    });
    wrapper.insertBefore(toolbar, textarea);
    textarea.style.display = 'block';
  });

});
