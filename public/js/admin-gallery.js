document.addEventListener('DOMContentLoaded', function () {
  // View toggle
  const gridViewBtn = document.getElementById('viewGrid');
  const tableViewBtn = document.getElementById('viewTable');
  const galleryContainer = document.getElementById('galleryContainer');

  if (gridViewBtn && tableViewBtn && galleryContainer) {
    gridViewBtn.addEventListener('click', function () {
      galleryContainer.classList.remove('table-view');
      galleryContainer.classList.add('grid-view');
      gridViewBtn.classList.add('active');
      tableViewBtn.classList.remove('active');
    });
    tableViewBtn.addEventListener('click', function () {
      galleryContainer.classList.remove('grid-view');
      galleryContainer.classList.add('table-view');
      tableViewBtn.classList.add('active');
      gridViewBtn.classList.remove('active');
    });
  }

  // Edit modal
  const editModal = document.getElementById('editModal');
  const editClose = document.getElementById('editClose');
  const editForm = document.getElementById('editForm');
  const galleryImgs = document.querySelectorAll('.gallery-img, .thumb');
  var galleryImageList = [];

  window.openEditModal = function (id, title, caption, description, projectId, category, year, status, featured, location, photographer, tags, altText, sortOrder) {
    document.getElementById('editId').value = id;
    document.getElementById('editTitle').value = title || '';
    document.getElementById('editCaption').value = caption || '';
    document.getElementById('editDescription').value = description || '';
    document.getElementById('editProject').value = projectId || '';
    document.getElementById('editCategory').value = category || 'other';
    document.getElementById('editYear').value = year || '';
    document.getElementById('editStatus').value = status || 'published';
    document.getElementById('editFeatured').checked = featured === true || featured === 'true';
    document.getElementById('editLocation').value = location || '';
    document.getElementById('editPhotographer').value = photographer || '';
    document.getElementById('editTags').value = tags || '';
    document.getElementById('editAltText').value = altText || '';
    document.getElementById('editSortOrder').value = sortOrder || 0;

    // Set image preview from card
    var card = document.querySelector('.gallery-card[data-id="' + id + '"]');
    var previewImg = document.getElementById('editImagePreview');
    var previewWrap = document.getElementById('editImagePreviewWrap');
    if (card) {
      var imgEl = card.querySelector('img.gallery-img');
      if (imgEl) {
        previewImg.src = imgEl.src;
        previewImg.classList.remove('hidden');
        previewWrap.querySelector('i') && (previewWrap.querySelector('i').style.display = 'none');
      }
    }

    editModal.classList.add('active');
  };

  if (editClose) editClose.addEventListener('click', function () { editModal.classList.remove('active'); });
  var editCancel = document.getElementById('editCancel');
  if (editCancel) editCancel.addEventListener('click', function () { editModal.classList.remove('active'); });
  if (editModal) editModal.addEventListener('click', function (e) { if (e.target === editModal) editModal.classList.remove('active'); });

  // Esc key close modal
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && editModal && editModal.classList.contains('active')) editModal.classList.remove('active');
  });

  // Bulk action
  const bulkActionBtn = document.getElementById('bulkActionBtn');
  const bulkActionForm = document.getElementById('bulkActionForm');

  if (bulkActionBtn && bulkActionForm) {
    bulkActionBtn.addEventListener('click', function () {
      const checked = document.querySelectorAll('.gallery-check:checked');
      if (!checked.length) {
        alert('কোনো ছবি নির্বাচন করা হয়নি!');
        return;
      }
      const action = document.getElementById('bulkAction').value;
      if (!action) {
        alert('একটি অ্যাকশন নির্বাচন করুন!');
        return;
      }
      if (action === 'delete' && !confirm('স্থায়ীভাবে মুছবেন?')) return;
      bulkActionForm.submit();
    });
  }

  // Master checkbox
  const masterCheck = document.getElementById('masterCheck');
  if (masterCheck) {
    masterCheck.addEventListener('change', function () {
      document.querySelectorAll('.gallery-check').forEach(function (cb) { cb.checked = masterCheck.checked; });
      updateBulkBtn();
    });
  }

  document.querySelectorAll('.gallery-check').forEach(function (cb) {
    cb.addEventListener('change', updateBulkBtn);
  });

  function updateBulkBtn() {
    var checked = document.querySelectorAll('.gallery-check:checked');
    var count = document.getElementById('selectedCount');
    if (count) count.textContent = checked.length ? checked.length + ' টি নির্বাচিত' : '';
    if (bulkActionBtn) {
      bulkActionBtn.disabled = !checked.length;
      bulkActionBtn.classList.toggle('opacity-50', !checked.length);
    }
  }
});