(function initDemoPage() {
  // ---------------- MODE A: React-style Controlled SPA Form ----------------
  const spaState = {
    spaFullname: '',
    spaEmail: '',
    spaProduct: '',
    spaVariant: '',
    spaPackage: 'basic',
    spaPriority: 'normal',
    spaNote: '',
    spaAgree: false,
    count: 0,
    delayedConfirmed: 0
  };

  const MOCK_CATALOG = [
    { name: 'Áo thun Basic', variants: ['Trắng - Size S', 'Trắng - Size M', 'Đen - Size L'] },
    { name: 'Áo sơ mi Lụa', variants: ['Kem - Size S', 'Be - Size M'] },
    { name: 'Váy Hoa Nhí', variants: ['Xanh pastel - Size M', 'Hồng - Size L'] },
    { name: 'Quần Tây Ống Suông', variants: ['Đen - Size S', 'Nâu - Size M'] }
  ];

  const spaForm = document.getElementById('spa-form');
  const spaFullname = document.getElementById('spa-fullname');
  const spaEmail = document.getElementById('spa-email');
  const spaProductSearch = document.getElementById('spa-product-search');
  const spaProductDropdown = document.getElementById('spa-product-dropdown');
  const spaVariant = document.getElementById('spa-variant');
  const spaPackage = document.getElementById('spa-package');
  const spaNote = document.getElementById('spa-note');
  const spaAgree = document.getElementById('spa-agree');
  const spaSubmitBtn = document.getElementById('spa-submit-btn');
  const spaSpawnBtn = document.getElementById('spa-spawn-btn');
  const spaResetCounterBtn = document.getElementById('spa-reset-counter');
  const spaDelayedArea = document.getElementById('spa-delayed-area');
  const spaCountEl = document.getElementById('spa-submit-count');
  const spaStatusEl = document.getElementById('spa-status');
  const spaHistoryEl = document.getElementById('spa-history');

  let searchTimerId = null;
  let variantTimerId = null;

  // Controlled-input listeners
  spaFullname.addEventListener('input', (e) => {
    spaState.spaFullname = e.target.value;
  });
  spaEmail.addEventListener('input', (e) => {
    spaState.spaEmail = e.target.value;
  });
  spaPackage.addEventListener('change', (e) => {
    spaState.spaPackage = e.target.value;
  });
  spaVariant.addEventListener('change', (e) => {
    spaState.spaVariant = e.target.value;
  });
  spaNote.addEventListener('input', (e) => {
    spaState.spaNote = e.target.value;
  });
  spaAgree.addEventListener('change', (e) => {
    spaState.spaAgree = Boolean(e.target.checked);
  });
  document.querySelectorAll('input[name="spaPriority"]').forEach((radio) => {
    radio.addEventListener('change', (e) => {
      if (e.target.checked) spaState.spaPriority = e.target.value;
    });
  });

  function loadAsyncVariants(productName) {
    clearTimeout(variantTimerId);
    spaVariant.innerHTML = '<option value="">Đang tải phân loại (350ms)...</option>';
    spaState.spaVariant = '';

    variantTimerId = setTimeout(() => {
      const found = MOCK_CATALOG.find((item) => item.name === productName);
      const variants = found ? found.variants : ['Mặc định'];
      spaVariant.innerHTML = '<option value="">-- Chọn phân loại --</option>';
      variants.forEach((v) => {
        const opt = document.createElement('option');
        opt.value = v;
        opt.textContent = v;
        spaVariant.appendChild(opt);
      });
    }, 350);
  }

  function renderLoadingDropdown() {
    spaProductDropdown.innerHTML = '';
    const li = document.createElement('li');
    li.className = 'autocomplete-item';
    li.setAttribute('role', 'option');
    li.setAttribute('aria-disabled', 'true');
    li.textContent = 'Đang tìm kiếm API (350ms)...';
    spaProductDropdown.appendChild(li);
    spaProductDropdown.hidden = false;
  }

  // Trigger async search specifically on keyup to mirror legacy/autocomplete search inputs
  spaProductSearch.addEventListener('keyup', (e) => {
    const query = (e.target.value || '').trim().toLowerCase();
    clearTimeout(searchTimerId);
    if (!query) {
      spaProductDropdown.hidden = true;
      spaProductDropdown.innerHTML = '';
      return;
    }

    renderLoadingDropdown();
    searchTimerId = setTimeout(() => {
      const matches = MOCK_CATALOG.filter((item) => item.name.toLowerCase().includes(query));
      spaProductDropdown.innerHTML = '';
      if (matches.length === 0) {
        const emptyLi = document.createElement('li');
        emptyLi.className = 'autocomplete-item';
        emptyLi.setAttribute('role', 'option');
        emptyLi.setAttribute('aria-disabled', 'true');
        emptyLi.textContent = 'Không có sản phẩm phù hợp';
        spaProductDropdown.appendChild(emptyLi);
        return;
      }

      matches.forEach((item) => {
        const li = document.createElement('li');
        li.className = 'autocomplete-item';
        li.setAttribute('role', 'option');
        li.textContent = item.name;
        li.addEventListener('mousedown', (ev) => {
          ev.preventDefault();
        });
        li.addEventListener('click', () => {
          spaProductSearch.value = item.name;
          spaState.spaProduct = item.name;
          spaProductDropdown.hidden = true;
          loadAsyncVariants(item.name);
        });
        spaProductDropdown.appendChild(li);
      });
    }, 350);
  });

  // Close autocomplete dropdown if input loses focus prematurely
  spaProductSearch.addEventListener('blur', () => {
    setTimeout(() => {
      spaProductDropdown.hidden = true;
    }, 80);
  });

  function resetSpaFormInputs() {
    clearTimeout(searchTimerId);
    clearTimeout(variantTimerId);
    spaForm.reset();
    spaProductDropdown.hidden = true;
    spaProductDropdown.innerHTML = '';
    spaVariant.innerHTML = '<option value="">-- Chờ chọn sản phẩm --</option>';
    spaState.spaFullname = '';
    spaState.spaEmail = '';
    spaState.spaProduct = '';
    spaState.spaVariant = '';
    spaState.spaPackage = 'basic';
    spaState.spaPriority = 'normal';
    spaState.spaNote = '';
    spaState.spaAgree = false;
  }

  spaForm.addEventListener('submit', (e) => {
    e.preventDefault();
    spaSubmitBtn.disabled = true;
    spaStatusEl.textContent = 'Đang xử lý bất đồng bộ (300ms)...';

    setTimeout(() => {
      spaState.count += 1;
      spaCountEl.textContent = String(spaState.count);
      const productPart = spaState.spaProduct
        ? ` | ${spaState.spaProduct}${spaState.spaVariant ? ` (${spaState.spaVariant})` : ''}`
        : '';
      const summary = `#${spaState.count}: ${spaState.spaFullname || '(trống)'} | ${spaState.spaEmail || '(trống)'}${productPart} | ${spaState.spaPackage} | ${spaState.spaPriority} | đồng ý=${spaState.spaAgree}`;
      spaStatusEl.textContent = `Đã gửi thành công (${new Date().toLocaleTimeString('vi-VN')})`;

      const li = document.createElement('li');
      li.textContent = summary;
      spaHistoryEl.prepend(li);

      resetSpaFormInputs();
      spaSubmitBtn.disabled = false;
    }, 300);
  });

  spaSpawnBtn.addEventListener('click', () => {
    spaDelayedArea.innerHTML = '<span style="color:#6b7280;font-size:12.5px;">Đang tải nút xác nhận (450ms)...</span>';
    setTimeout(() => {
      spaDelayedArea.innerHTML = '';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'spa-delayed-confirm-btn';
      btn.dataset.testid = 'spa-delayed-confirm';
      btn.className = 'btn-success';
      btn.textContent = 'Xác nhận nút render trễ';
      btn.addEventListener('click', () => {
        spaState.delayedConfirmed += 1;
        spaStatusEl.textContent = `Đã bấm nút render trễ (${spaState.delayedConfirmed} lần)`;
        spaDelayedArea.innerHTML = '';
      });
      spaDelayedArea.appendChild(btn);
    }, 450);
  });

  spaResetCounterBtn.addEventListener('click', () => {
    spaState.count = 0;
    spaState.delayedConfirmed = 0;
    spaCountEl.textContent = '0';
    spaHistoryEl.innerHTML = '';
    spaStatusEl.textContent = 'Đã reset bộ đếm SPA';
  });

  // ---------------- MODE B: Full Page Reload Form ----------------
  const LS_COUNT_KEY = 'autoclick_demo_reload_count';
  const LS_HISTORY_KEY = 'autoclick_demo_reload_history';

  const reloadCountEl = document.getElementById('reload-submit-count');
  const reloadLastInfoEl = document.getElementById('reload-last-info');
  const reloadHistoryEl = document.getElementById('reload-history');
  const reloadResetBtn = document.getElementById('reload-reset-counter');

  function readReloadHistory() {
    try {
      return JSON.parse(localStorage.getItem(LS_HISTORY_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function renderReloadStats() {
    const count = Number(localStorage.getItem(LS_COUNT_KEY) || '0');
    const history = readReloadHistory();
    reloadCountEl.textContent = String(count);
    reloadLastInfoEl.textContent = history[0] || 'Chưa có';
    reloadHistoryEl.innerHTML = '';
    history.slice(0, 15).forEach((entry) => {
      const li = document.createElement('li');
      li.textContent = entry;
      reloadHistoryEl.appendChild(li);
    });
  }

  const params = new URLSearchParams(window.location.search);
  if (params.has('reloadName') || params.has('reloadPhone')) {
    const prev = Number(localStorage.getItem(LS_COUNT_KEY) || '0');
    const next = prev + 1;
    localStorage.setItem(LS_COUNT_KEY, String(next));

    const entry = `#${next} (${new Date().toLocaleTimeString('vi-VN')}): ${params.get('reloadName') || '(trống)'} | ${params.get('reloadPhone') || '(trống)'} | ${params.get('reloadChannel') || ''}`;
    const history = readReloadHistory();
    history.unshift(entry);
    localStorage.setItem(LS_HISTORY_KEY, JSON.stringify(history.slice(0, 30)));

    // Clean URL params so manual refresh doesn't double-count
    window.history.replaceState({}, document.title, window.location.pathname);
  }

  reloadResetBtn.addEventListener('click', () => {
    localStorage.setItem(LS_COUNT_KEY, '0');
    localStorage.setItem(LS_HISTORY_KEY, '[]');
    renderReloadStats();
  });

  renderReloadStats();
})();
