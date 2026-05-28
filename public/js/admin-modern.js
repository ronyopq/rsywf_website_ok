(function() {
  'use strict';

  const SIDEBAR_STORAGE_KEY = 'admin_sidebar_state';
  const THEME_STORAGE_KEY = 'admin_theme';

  function getStored(key, def) {
    try { return localStorage.getItem(key) || def; } catch(e) { return def; }
  }
  function setStored(key, val) {
    try { localStorage.setItem(key, val); } catch(e) {}
  }

  // --- SIDEBAR ---
  const sidebar = document.getElementById('adminSidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const sidebarToggle = document.getElementById('sidebarToggle');
  const sidebarCollapseBtn = document.getElementById('sidebarCollapseBtn');
  const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');

  // Restore collapsed state
  if (sidebarCollapseBtn && getStored(SIDEBAR_STORAGE_KEY, 'expanded') === 'collapsed') {
    sidebar.classList.add('collapsed');
    document.body.classList.add('sidebar-collapsed');
  }

  // Desktop collapse toggle
  if (sidebarCollapseBtn) {
    sidebarCollapseBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      sidebar.classList.toggle('collapsed');
      document.body.classList.toggle('sidebar-collapsed');
      setStored(SIDEBAR_STORAGE_KEY, sidebar.classList.contains('collapsed') ? 'collapsed' : 'expanded');
    });
  }

  // Mobile sidebar toggle (hamburger)
  if (sidebarToggle) {
    sidebarToggle.addEventListener('click', function() {
      sidebar.classList.add('open');
      if (sidebarOverlay) sidebarOverlay.classList.add('open');
      document.body.style.overflow = 'hidden';
    });
  }

  // Close sidebar
  function closeSidebar() {
    sidebar.classList.remove('open');
    if (sidebarOverlay) sidebarOverlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  if (sidebarCloseBtn) {
    sidebarCloseBtn.addEventListener('click', closeSidebar);
  }

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', closeSidebar);
  }

  // Escape key
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      if (sidebar.classList.contains('open')) closeSidebar();
      closeAllDropdowns();
      closeAllModals();
    }
  });

  // --- SUBMENU TOGGLE ---
  document.querySelectorAll('.admin-sidebar-item-header').forEach(function(header) {
    header.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      var parent = this.closest('.admin-sidebar-item');
      if (!parent) return;

      var submenu = parent.nextElementSibling;
      if (submenu && submenu.classList.contains('admin-sidebar-submenu')) {
        var isOpen = submenu.classList.contains('open');
        submenu.classList.toggle('open');
        parent.classList.toggle('open');
        submenu.style.maxHeight = isOpen ? '0' : submenu.scrollHeight + 'px';
      }
    });

    // Auto-open submenu if a child is active
    var parent = header.closest('.admin-sidebar-item');
    if (parent) {
      var submenu = parent.nextElementSibling;
      if (submenu && submenu.classList.contains('admin-sidebar-submenu')) {
        var hasActive = submenu.querySelector('.admin-sidebar-subitem.active');
        if (hasActive) {
          submenu.classList.add('open');
          parent.classList.add('open');
          submenu.style.maxHeight = submenu.scrollHeight + 'px';
        }
      }
    }
  });

  // --- PROFILE DROPDOWN ---
  var profileTrigger = document.getElementById('profileDropdown');
  var profileMenu = document.getElementById('profileMenu');

  if (profileTrigger && profileMenu) {
    profileTrigger.addEventListener('click', function(e) {
      e.stopPropagation();
      var isOpen = profileMenu.classList.contains('open');
      closeAllDropdowns();
      if (!isOpen) {
        profileMenu.classList.add('open');
        profileTrigger.classList.add('open');
      }
    });
  }

  // Close dropdowns on outside click
  document.addEventListener('click', function() {
    closeAllDropdowns();
  });

  function closeAllDropdowns() {
    document.querySelectorAll('.admin-dropdown-menu.open').forEach(function(el) {
      el.classList.remove('open');
    });
    document.querySelectorAll('.admin-topbar-profile.open').forEach(function(el) {
      el.classList.remove('open');
    });
  }

  // --- NOTIFICATION DROPDOWN ---
  var notifBtn = document.getElementById('notificationBtn');
  var notifDropdown = document.getElementById('notifDropdown');
  if (notifBtn && notifDropdown) {
    notifBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      var isOpen = notifDropdown.classList.contains('open');
      closeAllDropdowns();
      if (!isOpen) {
        notifDropdown.classList.add('open');
        notifBtn.classList.add('open');
      }
    });
  }

  // --- CONFIRM MODAL ---
  window.adminConfirm = function(message, title, callback) {
    title = title || 'নিশ্চিত করুন';
    var overlay = document.createElement('div');
    overlay.className = 'admin-modal-overlay open';
    overlay.innerHTML =
      '<div class="admin-modal" style="max-width:400px">' +
        '<div class="admin-modal-header">' +
          '<h3 class="admin-modal-title">' + title + '</h3>' +
          '<button class="admin-modal-close" onclick="this.closest(\'.admin-modal-overlay\').remove()">&times;</button>' +
        '</div>' +
        '<div class="admin-modal-body">' +
          '<i class="fas fa-exclamation-triangle" style="color:var(--admin-warning);font-size:24px;float:left;margin-right:12px"></i>' +
          '<p style="margin:4px 0;font-size:14px">' + message + '</p>' +
        '</div>' +
        '<div class="admin-modal-footer">' +
          '<button class="admin-btn admin-btn-secondary admin-btn-cancel">বাতিল</button>' +
          '<button class="admin-btn admin-btn-danger admin-btn-confirm">নিশ্চিত করুন</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    overlay.querySelector('.admin-btn-cancel').addEventListener('click', function() {
      overlay.remove();
      if (callback) callback(false);
    });
    overlay.querySelector('.admin-btn-confirm').addEventListener('click', function() {
      overlay.remove();
      if (callback) callback(true);
    });
    overlay.addEventListener('click', function(e) {
      if (e.target === overlay) {
        overlay.remove();
        if (callback) callback(false);
      }
    });
  };

  // Attach to data-confirm links
  document.addEventListener('click', function(e) {
    var el = e.target.closest('[data-confirm]');
    if (!el) return;
    e.preventDefault();
    var msg = el.getAttribute('data-confirm') || 'আপনি কি নিশ্চিত?';
    var href = el.getAttribute('href');
    adminConfirm(msg, 'নিশ্চিত করুন', function(confirmed) {
      if (confirmed && href) window.location.href = href;
    });
  });

  // --- ALERT DISMISS ---
  document.addEventListener('click', function(e) {
    var closeBtn = e.target.closest('.admin-alert-close');
    if (closeBtn) {
      var alert = closeBtn.closest('.admin-alert');
      if (alert) alert.remove();
    }
  });

  // --- DARK MODE TOGGLE ---
  var themeToggle = document.getElementById('themeToggle');
  if (themeToggle) {
    var savedTheme = getStored(THEME_STORAGE_KEY, 'light');
    if (savedTheme === 'dark') document.body.classList.add('admin-dark');

    themeToggle.addEventListener('click', function() {
      document.body.classList.toggle('admin-dark');
      setStored(THEME_STORAGE_KEY, document.body.classList.contains('admin-dark') ? 'dark' : 'light');
    });
  }

  // --- MOBILE FORM ENHANCEMENT ---
  // Ensure file inputs show filename
  document.addEventListener('change', function(e) {
    var input = e.target.closest('input[type="file"]');
    if (input && input.nextElementSibling && input.nextElementSibling.classList.contains('admin-form-file-label')) {
      var names = Array.from(input.files).map(function(f) { return f.name; }).join(', ');
      input.nextElementSibling.textContent = names || 'ফাইল নির্বাচন করুন';
    }
  });

  // --- AUTO CLOSE TOAST ---
  var toast = document.getElementById('adminToast');
  if (toast && toast.textContent.trim()) {
    setTimeout(function() {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-10px)';
      setTimeout(function() { toast.style.display = 'none'; }, 300);
    }, 4000);
  }

  // --- TABLE SORTING ---
  document.addEventListener('click', function(e) {
    var th = e.target.closest('th');
    if (!th) return;
    var table = th.closest('table[data-sortable]');
    if (!table || table.getAttribute('data-sort-initialized') === 'false') return;

    var tbody = table.querySelector('tbody');
    if (!tbody) return;

    var colIdx = Array.from(th.parentNode.children).indexOf(th);
    var isAsc = th.classList.contains('sort-asc');
    var isDesc = th.classList.contains('sort-desc');

    // Clear all sort classes
    table.querySelectorAll('th').forEach(function(h) {
      h.classList.remove('sort-asc', 'sort-desc');
    });

    var direction = (!isAsc && !isDesc) ? 'asc' : (isAsc ? 'desc' : 'asc');
    th.classList.add('sort-' + direction);

    var rows = Array.from(tbody.querySelectorAll('tr'));
    rows.sort(function(a, b) {
      var aVal = (a.children[colIdx] ? a.children[colIdx].textContent.trim() : '');
      var bVal = (b.children[colIdx] ? b.children[colIdx].textContent.trim() : '');
      var aNum = parseFloat(aVal.replace(/,/g, ''));
      var bNum = parseFloat(bVal.replace(/,/g, ''));
      if (!isNaN(aNum) && !isNaN(bNum)) {
        return direction === 'asc' ? aNum - bNum : bNum - aNum;
      }
      // Date check
      var aDate = Date.parse(aVal);
      var bDate = Date.parse(bVal);
      if (!isNaN(aDate) && !isNaN(bDate)) {
        return direction === 'asc' ? aDate - bDate : bDate - aDate;
      }
      return direction === 'asc' ? aVal.localeCompare(bVal, 'bn') : bVal.localeCompare(aVal, 'bn');
    });
    rows.forEach(function(r) { tbody.appendChild(r); });
  });

  // --- NOTIFICATION POLLING ---
  var notifBadge = document.getElementById('notifBadge');
  var notifList = document.getElementById('notifList');
  var notifCount = 0;

  function pollNotifications() {
    fetch('/admin/api/notifications')
      .then(function(r) { return r.json(); })
      .then(function(data) {
        if (!data) return;
        notifCount = data.count || 0;
        if (notifBadge) {
          notifBadge.textContent = notifCount > 99 ? '99+' : notifCount;
          notifBadge.style.display = notifCount > 0 ? 'flex' : 'none';
        }
        if (notifList && data.notifications) {
          var html = '';
          if (data.notifications.length === 0) {
            html = '<div class="admin-notif-empty"><i class="fas fa-check-circle"></i><span>কোনো নোটিফিকেশন নেই</span></div>';
          } else {
            data.notifications.slice(0, 10).forEach(function(n) {
              var icon = n.type === 'success' ? 'fa-check-circle' : n.type === 'danger' ? 'fa-exclamation-circle' : n.type === 'warning' ? 'fa-exclamation-triangle' : 'fa-info-circle';
              var color = n.type === 'success' ? 'var(--admin-success)' : n.type === 'danger' ? 'var(--admin-danger)' : n.type === 'warning' ? 'var(--admin-warning)' : 'var(--admin-primary)';
              html += '<a href="' + (n.link || '#') + '" class="admin-notif-item' + (n.read ? '' : ' unread') + '" data-id="' + n.id + '">' +
                '<div class="admin-notif-icon" style="color:' + color + '"><i class="fas ' + icon + '"></i></div>' +
                '<div class="admin-notif-content">' +
                  '<div class="admin-notif-title">' + (n.title || '') + '</div>' +
                  '<div class="admin-notif-message">' + (n.message || '') + '</div>' +
                '</div>' +
              '</a>';
            });
          }
          notifList.innerHTML = html;

          // Mark as read on click
          notifList.querySelectorAll('.admin-notif-item').forEach(function(item) {
            item.addEventListener('click', function(e) {
              var id = this.getAttribute('data-id');
              if (id) {
                fetch('/admin/api/notifications/read/' + id, { method: 'POST' });
              }
              // Allow navigation to link
            });
          });
        }
      })
      .catch(function() {});
  }

  // Initial poll + interval
  pollNotifications();
  setInterval(pollNotifications, 30000);

})();
