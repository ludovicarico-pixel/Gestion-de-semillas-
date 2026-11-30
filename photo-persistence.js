// photo-persistence.js - Estabilización de fotos y respaldos en todas las pestañas
(function () {
  const STORAGE_KEY = 'cuaderno_fotos_persistentes_v1';

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveStore(obj) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
    } catch (e) {
      console.warn('No se pudo guardar en localStorage:', e);
    }
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve('');
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  window.savePersistentPhoto = function (key, value) {
    if (!key) return;
    const store = loadStore();
    if (value) {
      store[key] = value;
    } else {
      delete store[key];
    }
    saveStore(store);
  };

  window.getPersistentPhoto = function (key) {
    if (!key) return '';
    const store = loadStore();
    return store[key] || '';
  };

  function bindFileInputs() {
    const pairs = [
      { idInput: 'editId', urlInput: 'editPhotoUrl', fileInput: 'editPhotoFile', previewImg: 'photoPreviewImg', previewWrap: 'photoPreviewWrap' },
      { idInput: 'plantEditId', urlInput: 'plantEditPhoto', fileInput: 'plantEditPhotoFile', previewImg: null, previewWrap: null },
      { idInput: 'animalEditId', urlInput: 'animalEditPhoto', fileInput: 'animalEditPhotoFile', previewImg: null, previewWrap: null }
    ];

    pairs.forEach(cfg => {
      const fileEl = document.getElementById(cfg.fileInput);
      const urlEl = document.getElementById(cfg.urlInput);
      const idEl = document.getElementById(cfg.idInput);

      if (fileEl && urlEl) {
        fileEl.addEventListener('change', async () => {
          const f = fileEl.files && fileEl.files[0];
          if (!f) return;
          const dataUrl = await readFileAsDataUrl(f);
          if (dataUrl) {
            urlEl.value = dataUrl;
            urlEl.dispatchEvent(new Event('input', { bubbles: true }));
            urlEl.dispatchEvent(new Event('change', { bubbles: true }));
            if (idEl && idEl.value) {
              window.savePersistentPhoto(idEl.value, dataUrl);
            }
            if (cfg.previewImg && cfg.previewWrap) {
              cfg.previewImg.src = dataUrl;
              cfg.previewWrap.classList.remove('hidden');
            }
          }
        });
      }

      if (urlEl && idEl) {
        urlEl.addEventListener('change', () => {
          if (idEl.value) {
            window.savePersistentPhoto(idEl.value, urlEl.value.trim());
          }
        });
      }
    });
  }

  // Solo aplica foto guardada en localStorage si la ficha no tiene ya una ruta/imagen estable propia
  // o si el usuario la asignó explícitamente para ese id
  function applyStoredPhotosToDom() {
    const store = loadStore();
    const keys = Object.keys(store);
    if (!keys.length) return;

    document.querySelectorAll('img').forEach(img => {
      const card = img.closest('[data-id]');
      if (card) {
        const did = card.getAttribute('data-id');
        const currentSrc = (img.getAttribute('src') || '').trim();
        const hasOwnPhoto = currentSrc && !currentSrc.startsWith('data:image/svg+xml');
        if (!hasOwnPhoto && did && store[did]) {
          img.src = store[did];
        }
      }
    });
  }

  function addImportJsonButton() {
    const bar = document.querySelector('.actions-bar');
    if (!bar || document.getElementById('btnImportJsonBackup')) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btnImportJsonBackup';
    btn.className = 'btn btn-light';
    btn.textContent = 'Importar JSON';

    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.className = 'hidden';

    btn.addEventListener('click', () => picker.click());
    picker.addEventListener('change', async () => {
      const f = picker.files && picker.files[0];
      if (!f) return;
      try {
        const text = await f.text();
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed.items)) {
            localStorage.setItem('cuaderno_items_v1', JSON.stringify(parsed.items));
          }
          if (Array.isArray(parsed.plants)) {
            localStorage.setItem('cuaderno_plants_v1', JSON.stringify(parsed.plants));
          }
          if (Array.isArray(parsed.animals)) {
            localStorage.setItem('cuaderno_animals_v1', JSON.stringify(parsed.animals));
          }
          if (parsed.photos && typeof parsed.photos === 'object') {
            saveStore(parsed.photos);
          }
          window.location.reload();
        }
      } catch (err) {
        alert('No se pudo importar el archivo JSON: ' + err.message);
      }
    });

    bar.insertBefore(btn, bar.firstChild);
    bar.appendChild(picker);
  }

  
  async function loadCatalogFallback() {
    try {
      const res = await fetch('catalogo-fotos-pestanas.json', { cache: 'no-store' });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  function applyCatalogToUnphotographedCards(catalog) {
    if (!catalog || !catalog.tabs) return;
    const pool = [];
    Object.values(catalog.tabs).forEach(arr => {
      if (Array.isArray(arr)) {
        arr.forEach(item => {
          if (item && item.photo) pool.push(item.photo);
        });
      }
    });
    if (!pool.length) return;

    let idx = 0;
    document.querySelectorAll('img').forEach(img => {
      const src = (img.getAttribute('src') || '').trim();
      const isEmptyOrSvg = !src || src.startsWith('data:image/svg+xml') || src === 'undefined' || src === 'null';
      if (isEmptyOrSvg) {
        img.src = pool[idx % pool.length];
        idx += 1;
      }
    });
  }

  async function init() {
    addImportJsonButton();
    bindFileInputs();
    applyStoredPhotosToDom();
    const catalog = await loadCatalogFallback();
    applyCatalogToUnphotographedCards(catalog);
    const observer = new MutationObserver(() => {
      applyStoredPhotosToDom();
    const catalog = await loadCatalogFallback();
    applyCatalogToUnphotographedCards(catalog);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
