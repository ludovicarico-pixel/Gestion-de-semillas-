// garden-tab.js - Gestiona la pestaña "Plantas del Jardín" en index.html
(function () {
  const GARDEN_URL = './jardin-datos.json?v=' + Date.now();

  let state = {
    zones: [],
    plants: [],
    zoneFilter: 'ALL',
    statusFilter: 'ALL',
    categoryFilter: 'ALL',
    search: '',
    view: 'cards'
  };

  function makeFallbackSvg(title) {
    const safe = String(title || 'Planta del Jardín').replace(/[<>&"]/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420">
      <rect width="800" height="420" fill="#e6f2ea"/>
      <text x="50%" y="46%" dominant-baseline="middle" text-anchor="middle" fill="#1f5c38" font-family="sans-serif" font-size="28" font-weight="bold">${safe}</text>
      <text x="50%" y="56%" dominant-baseline="middle" text-anchor="middle" fill="#5d6a60" font-family="sans-serif" font-size="16">Sube la imagen en .jpg para verla aquí</text>
    </svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function openGardenLightbox(src, caption) {
    const overlay = document.getElementById('photoLightbox');
    const img = document.getElementById('lightboxImg');
    const text = document.getElementById('lightboxText');
    if (!overlay || !img) return;
    img.src = src;
    if (text) text.textContent = caption || '';
    overlay.classList.remove('hidden');
  }

  function bindTabs() {
    const tabSeeds = document.getElementById('tabSeeds');
    const tabPlants = document.getElementById('tabPlants');
    const tabGarden = document.getElementById('tabGarden');
    const tabAnimals = document.getElementById('tabAnimals');

    const secSeeds = document.getElementById('seedsSection');
    const secPlants = document.getElementById('plantsSection');
    const secGarden = document.getElementById('gardenSection');
    const secAnimals = document.getElementById('animalsSection');

    if (!tabGarden || !secGarden) return;

    function activateGarden() {
      [tabSeeds, tabPlants, tabGarden, tabAnimals].forEach(b => b && b.classList.remove('active'));
      [secSeeds, secPlants, secGarden, secAnimals].forEach(s => s && s.classList.add('hidden'));
      tabGarden.classList.add('active');
      secGarden.classList.remove('hidden');
      renderGarden();
    }

    tabGarden.addEventListener('click', activateGarden);

    [tabSeeds, tabPlants, tabAnimals].forEach(btn => {
      if (!btn) return;
      btn.addEventListener('click', () => {
        tabGarden.classList.remove('active');
        secGarden.classList.add('hidden');
      });
    });
  }

  function getFilteredPlants() {
    return state.plants.filter(p => {
      if (state.zoneFilter !== 'ALL') {
        const matchesZone = Array.isArray(p.locations) && p.locations.some(l => l.zone === state.zoneFilter);
        if (!matchesZone) return false;
      }
      if (state.statusFilter !== 'ALL' && p.status !== state.statusFilter) {
        return false;
      }
      if (state.categoryFilter !== 'ALL' && p.category !== state.categoryFilter) {
        return false;
      }
      if (state.search) {
        const q = state.search.toLowerCase();
        const hay = [
          p.commonName,
          p.scientificName,
          p.category,
          p.status,
          p.diagnosis,
          p.care,
          ...(Array.isArray(p.locations) ? p.locations.map(l => `${l.zone} ${l.reason}`) : [])
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderStats() {
    const grid = document.getElementById('gardenStatsGrid');
    if (!grid) return;
    const total = state.plants.length;
    const goodCount = state.plants.filter(p => p.status === 'Bueno').length;
    const regularCount = state.plants.filter(p => p.status === 'Regular').length;
    const zonesCount = state.zones.length;

    grid.innerHTML = `
      <div class="stat-box">
        <div class="stat-title">Especies del jardín</div>
        <div class="stat-num">${total}</div>
        <div class="stat-desc">Fichas registradas en el jardín</div>
      </div>
      <div class="stat-box">
        <div class="stat-title">Estado bueno</div>
        <div class="stat-num">${goodCount}</div>
        <div class="stat-desc">Buen vigor y aspecto general</div>
      </div>
      <div class="stat-box">
        <div class="stat-title">Revisar / Regular</div>
        <div class="stat-num">${regularCount}</div>
        <div class="stat-desc">Con observaciones o cuidados</div>
      </div>
      <div class="stat-box">
        <div class="stat-title">Zonas del jardín</div>
        <div class="stat-num">${zonesCount}</div>
        <div class="stat-desc">Bancal, escaleras, muro y parterre</div>
      </div>
    `;
  }

  function renderZones() {
    const grid = document.getElementById('gardenZonesSummaryGrid');
    const btnAll = document.getElementById('btnGardenZoneAll');
    if (!grid) return;

    if (btnAll) {
      btnAll.classList.toggle('active', state.zoneFilter === 'ALL');
    }

    grid.innerHTML = state.zones.map(z => {
      const count = state.plants.filter(p => Array.isArray(p.locations) && p.locations.some(l => l.zone === z.name)).length;
      const active = state.zoneFilter === z.name ? 'active-zone' : '';
      return `
        <div class="zone-card ${active}" data-zone-name="${z.name}">
          <div class="zone-card-top">
            <span class="zone-card-title">${z.name}</span>
            <span class="pill">${count} especies</span>
          </div>
          <p class="zone-card-desc">${z.description}</p>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.zone-card').forEach(card => {
      card.addEventListener('click', () => {
        const zName = card.getAttribute('data-zone-name');
        state.zoneFilter = (state.zoneFilter === zName) ? 'ALL' : zName;
        const sel = document.getElementById('gardenZoneFilter');
        if (sel) sel.value = state.zoneFilter;
        renderGarden();
      });
    });
  }

  function renderCards(list) {
    const container = document.getElementById('gardenCardsContainer');
    if (!container) return;

    if (!list.length) {
      container.innerHTML = `<div class="zones-panel"><p class="subtitle-dark">No hay plantas del jardín que coincidan con el filtro seleccionado.</p></div>`;
      return;
    }

    container.innerHTML = list.map(p => {
      const statusClass = p.status === 'Bueno' ? 'pill' : 'pill pill-warn';
      const fallback = makeFallbackSvg(p.commonName);
      const imgSrc = p.photo || fallback;
      const locs = Array.isArray(p.locations) ? p.locations.map(l => `
        <div class="loc-item">
          <div class="loc-item-head">
            <span class="loc-zone-name">${l.zone}</span>
          </div>
          <p class="loc-reason">${l.reason}</p>
        </div>
      `).join('') : '';

      return `
        <article class="plant-card">
          <div class="plant-photo-banner" data-img="${imgSrc}" data-caption="${p.commonName} (${p.scientificName})">
            <img src="${imgSrc}" alt="${p.commonName}" onerror="this.onerror=null;this.src='${fallback}';">
            <div class="plant-photo-badges">
              <span class="pill pill-dark">${p.category}</span>
              <span class="${statusClass}">${p.status}</span>
            </div>
          </div>
          <div class="plant-body">
            <div class="item-top">
              <div>
                <h3 class="item-title">${p.commonName}</h3>
                <div class="item-sub">${p.scientificName}</div>
              </div>
            </div>
            <div class="plant-locations-box">
              <div class="plant-section-label">Ubicaciones en el jardín</div>
              ${locs}
            </div>
            <div class="care-box">
              <div class="care-box-title">Diagnóstico y Cuidados</div>
              <p><strong>Estado:</strong> ${p.diagnosis}</p>
              <p><strong>Cuidados:</strong> ${p.care}</p>
            </div>
          </div>
        </article>
      `;
    }).join('');

    container.querySelectorAll('.plant-photo-banner').forEach(banner => {
      banner.addEventListener('click', () => {
        const imgEl = banner.querySelector('img');
        openGardenLightbox(imgEl ? imgEl.src : banner.getAttribute('data-img'), banner.getAttribute('data-caption'));
      });
    });
  }

  function renderTable(list) {
    const container = document.getElementById('gardenTableContainer');
    if (!container) return;

    const rows = list.map(p => {
      const zonesText = Array.isArray(p.locations) ? p.locations.map(l => l.zone).join(', ') : '';
      return `
        <tr>
          <td><strong>${p.commonName}</strong><br><span class="item-sub">${p.scientificName}</span></td>
          <td>${p.category}</td>
          <td><span class="${p.status === 'Bueno' ? 'pill' : 'pill pill-warn'}">${p.status}</span></td>
          <td>${zonesText}</td>
          <td>${p.diagnosis}</td>
          <td>${p.care}</td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Especie</th>
            <th>Grupo</th>
            <th>Estado</th>
            <th>Zonas</th>
            <th>Diagnóstico</th>
            <th>Cuidados</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  function renderGarden() {
    renderStats();
    renderZones();

    const filtered = getFilteredPlants();
    const countText = document.getElementById('gardenCountText');
    if (countText) {
      countText.textContent = `Mostrando ${filtered.length} de ${state.plants.length} especies del jardín`;
    }

    const cardsEl = document.getElementById('gardenCardsContainer');
    const tableEl = document.getElementById('gardenTableContainer');
    const btnCards = document.getElementById('btnGardenCards');
    const btnTable = document.getElementById('btnGardenTable');

    if (state.view === 'table') {
      if (cardsEl) cardsEl.classList.add('hidden');
      if (tableEl) tableEl.classList.remove('hidden');
      if (btnCards) btnCards.classList.remove('active');
      if (btnTable) btnTable.classList.add('active');
      renderTable(filtered);
    } else {
      if (cardsEl) cardsEl.classList.remove('hidden');
      if (tableEl) tableEl.classList.add('hidden');
      if (btnCards) btnCards.classList.add('active');
      if (btnTable) btnTable.classList.remove('active');
      renderCards(filtered);
    }
  }

  function bindControls() {
    const searchIn = document.getElementById('gardenSearchInput');
    const zoneSel = document.getElementById('gardenZoneFilter');
    const statusSel = document.getElementById('gardenStatusFilter');
    const catSel = document.getElementById('gardenCategoryFilter');
    const btnAll = document.getElementById('btnGardenZoneAll');
    const btnClear = document.getElementById('btnGardenClear');
    const btnCards = document.getElementById('btnGardenCards');
    const btnTable = document.getElementById('btnGardenTable');

    if (searchIn) {
      searchIn.addEventListener('input', () => {
        state.search = searchIn.value.trim();
        renderGarden();
      });
    }
    if (zoneSel) {
      zoneSel.addEventListener('change', () => {
        state.zoneFilter = zoneSel.value;
        renderGarden();
      });
    }
    if (statusSel) {
      statusSel.addEventListener('change', () => {
        state.statusFilter = statusSel.value;
        renderGarden();
      });
    }
    if (catSel) {
      catSel.addEventListener('change', () => {
        state.categoryFilter = catSel.value;
        renderGarden();
      });
    }
    if (btnAll) {
      btnAll.addEventListener('click', () => {
        state.zoneFilter = 'ALL';
        if (zoneSel) zoneSel.value = 'ALL';
        renderGarden();
      });
    }
    if (btnClear) {
      btnClear.addEventListener('click', () => {
        state.zoneFilter = 'ALL';
        state.statusFilter = 'ALL';
        state.categoryFilter = 'ALL';
        state.search = '';
        if (searchIn) searchIn.value = '';
        if (zoneSel) zoneSel.value = 'ALL';
        if (statusSel) statusSel.value = 'ALL';
        if (catSel) catSel.value = 'ALL';
        renderGarden();
      });
    }
    if (btnCards) {
      btnCards.addEventListener('click', () => {
        state.view = 'cards';
        renderGarden();
      });
    }
    if (btnTable) {
      btnTable.addEventListener('click', () => {
        state.view = 'table';
        renderGarden();
      });
    }
  }

  async function init() {
    bindTabs();
    bindControls();
    try {
      const res = await fetch(GARDEN_URL);
      if (res.ok) {
        const data = await res.json();
        state.zones = Array.isArray(data.zones) ? data.zones : [];
        state.plants = Array.isArray(data.plants) ? data.plants : [];
      }
    } catch (e) {
      console.warn('No se pudo cargar jardin-datos.json:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
