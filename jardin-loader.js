// jardin-loader.js - Integra automáticamente jardin-datos.json en el Cuaderno de Huerto, Plantas y Animalitos
(function () {
  const GARDEN_JSON_URL = './jardin-datos.json?v=' + Date.now();

  function makeFallbackSvg(title) {
    const safe = String(title || 'Planta del Jardín').replace(/[<>&"]/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420">
      <rect width="800" height="420" fill="#e6f2ea"/>
      <text x="50%" y="46%" dominant-baseline="middle" text-anchor="middle" fill="#1f5c38" font-family="sans-serif" font-size="28" font-weight="bold">${safe}</text>
      <text x="50%" y="56%" dominant-baseline="middle" text-anchor="middle" fill="#5d6a60" font-family="sans-serif" font-size="16">Sube la foto en formato .jpg para verla aquí</text>
    </svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function normalizeGardenPlant(p) {
    const locs = Array.isArray(p.locations) ? p.locations.map(l => ({
      zoneId: l.zoneId || 'jardin',
      zone: l.zone || l.zoneName || 'Jardín',
      count: l.count || 1,
      reason: l.reason || ''
    })) : [];

    return {
      id: p.id || ('jardin-' + Math.random().toString(36).slice(2, 8)),
      commonName: p.commonName || p.name || 'Planta de jardín',
      name: p.commonName || p.name || 'Planta de jardín',
      scientificName: p.scientificName || '',
      scientific: p.scientificName || '',
      category: p.category || 'Jardín',
      status: p.status || 'Bueno',
      photo: p.photo || (Array.isArray(p.photos) && p.photos[0]) || '',
      photos: Array.isArray(p.photos) ? p.photos : (p.photo ? [p.photo] : []),
      locations: locs,
      diagnosis: p.diagnosis || '',
      care: p.care || '',
      notes: [p.diagnosis, p.care].filter(Boolean).join(' · ')
    };
  }

  async function loadGardenIntoApp() {
    try {
      const res = await fetch(GARDEN_JSON_URL);
      if (!res.ok) return;
      const gardenData = await res.json();
      const gardenZones = Array.isArray(gardenData.zones) ? gardenData.zones : [];
      const gardenPlants = Array.isArray(gardenData.plants) ? gardenData.plants.map(normalizeGardenPlant) : [];

      window.JARDIN_DATA = { zones: gardenZones, plants: gardenPlants };

      // Intentar inyectar en estructuras globales comunes de app.js si existen
      const candidateZoneArrays = [window.PLANT_ZONES, window.ZONES, window.zones];
      candidateZoneArrays.forEach(arr => {
        if (Array.isArray(arr)) {
          gardenZones.forEach(gz => {
            if (!arr.some(z => z.id === gz.id || z.name === gz.name)) {
              arr.push(gz);
            }
          });
        }
      });

      const candidatePlantArrays = [window.PLANTS_DATA, window.PLANTS, window.plants, window.speciesData];
      candidatePlantArrays.forEach(arr => {
        if (Array.isArray(arr)) {
          gardenPlants.forEach(gp => {
            if (!arr.some(x => x.id === gp.id || (x.commonName || x.name) === gp.commonName)) {
              arr.push(gp);
            }
          });
        }
      });

      // También sincronizar en localStorage si la app guarda plantas ahí
      ['plants', 'cuaderno_plants', 'garden_plants', 'plantSpecies'].forEach(key => {
        try {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              let changed = false;
              gardenPlants.forEach(gp => {
                if (!parsed.some(x => x.id === gp.id || (x.commonName || x.name) === gp.commonName)) {
                  parsed.push(gp);
                  changed = true;
                }
              });
              if (changed) localStorage.setItem(key, JSON.stringify(parsed));
            }
          }
        } catch (_) {}
      });

      // Re-renderizar si existe una función de render global
      ['renderAll', 'renderPlants', 'init', 'refreshUI'].forEach(fnName => {
        if (typeof window[fnName] === 'function') {
          try { window[fnName](); } catch (_) {}
        }
      });

      // Fallback visual: si el contenedor de plantas está en pantalla y no muestra las del jardín,
      // añadir un bloque limpio con el resumen y fichas del jardín debajo o al cambiar de pestaña
      setupGardenPanelObserver(gardenZones, gardenPlants);
    } catch (err) {
      console.warn('No se pudo cargar jardin-datos.json:', err);
    }
  }

  function renderFallbackGardenSection(gardenZones, gardenPlants) {
    const existing = document.getElementById('jardin-extra-section');
    if (existing) return;

    // Buscar contenedor principal de plantas
    const plantsContainer =
      document.querySelector('#plantsView, #plants-section, [data-tab-panel="plants"], .plant-cards-grid')?.parentElement ||
      document.querySelector('main.container, .container');

    if (!plantsContainer) return;

    // Solo mostrar si la pestaña de Plantas está activa o visible
    const activeTab = document.querySelector('.tab-btn.active');
    if (activeTab && !/plantas/i.test(activeTab.textContent || '')) return;

    // Evitar duplicar si app.js ya pintó las tarjetas del jardín
    if (plantsContainer.textContent && plantsContainer.textContent.includes('Bancal de cultivo')) return;

    const wrapper = document.createElement('section');
    wrapper.id = 'jardin-extra-section';
    wrapper.style.marginTop = '24px';

    const zonesHtml = gardenZones.map(z => `
      <div class="zone-card" data-jardin-zone="${z.id}">
        <div class="zone-card-top">
          <span class="zone-card-title">${z.name}</span>
          <span class="pill">${gardenPlants.filter(p => p.locations.some(l => l.zoneId === z.id)).length} especies</span>
        </div>
        <p class="zone-card-desc">${z.description}</p>
      </div>
    `).join('');

    const cardsHtml = gardenPlants.map(p => {
      const statusClass = p.status === 'Bueno' ? 'pill' : (p.status === 'Regular' ? 'pill pill-warn' : 'pill pill-bad');
      const imgSrc = p.photo || makeFallbackSvg(p.commonName);
      const locsHtml = p.locations.map(l => `
        <div class="loc-item">
          <div class="loc-item-head">
            <span class="loc-zone-name">${l.zone}</span>
          </div>
          <p class="loc-reason">${l.reason}</p>
        </div>
      `).join('');

      return `
        <article class="plant-card" data-jardin-zones="${p.locations.map(l => l.zoneId).join(',')}">
          <div class="plant-photo-banner">
            <img src="${imgSrc}" alt="${p.commonName}" onerror="this.onerror=null;this.src='${makeFallbackSvg(p.commonName)}';">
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
              ${locsHtml}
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

    wrapper.innerHTML = `
      <div class="zones-panel">
        <div class="zones-panel-head">
          <div>
            <h2>Zonas del Jardín (Nuevas)</h2>
            <p class="subtitle-dark">Pulsa una zona para filtrar o vuelve a pulsar para ver todas las plantas del jardín</p>
          </div>
          <button type="button" class="btn btn-light" id="jardin-reset-filter">Ver todas (${gardenPlants.length})</button>
        </div>
        <div class="zones-summary-grid">${zonesHtml}</div>
      </div>
      <div class="plant-cards-grid" id="jardin-cards-grid">${cardsHtml}</div>
    `;

    plantsContainer.appendChild(wrapper);

    // Filtrado por zona
    let selectedZone = null;
    wrapper.querySelectorAll('[data-jardin-zone]').forEach(card => {
      card.addEventListener('click', () => {
        const zId = card.getAttribute('data-jardin-zone');
        selectedZone = (selectedZone === zId) ? null : zId;
        wrapper.querySelectorAll('[data-jardin-zone]').forEach(c => {
          c.classList.toggle('active-zone', c.getAttribute('data-jardin-zone') === selectedZone);
        });
        wrapper.querySelectorAll('#jardin-cards-grid .plant-card').forEach(pCard => {
          const zList = (pCard.getAttribute('data-jardin-zones') || '').split(',');
          pCard.classList.toggle('hidden', Boolean(selectedZone && !zList.includes(selectedZone)));
        });
      });
    });

    const resetBtn = wrapper.querySelector('#jardin-reset-filter');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        selectedZone = null;
        wrapper.querySelectorAll('[data-jardin-zone]').forEach(c => c.classList.remove('active-zone'));
        wrapper.querySelectorAll('#jardin-cards-grid .plant-card').forEach(pCard => pCard.classList.remove('hidden'));
      });
    }
  }

  function setupGardenPanelObserver(gardenZones, gardenPlants) {
    renderFallbackGardenSection(gardenZones, gardenPlants);
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn, button');
      if (!btn) return;
      setTimeout(() => {
        const activeTab = document.querySelector('.tab-btn.active');
        const extra = document.getElementById('jardin-extra-section');
        if (activeTab && /plantas/i.test(activeTab.textContent || '')) {
          renderFallbackGardenSection(gardenZones, gardenPlants);
          if (extra) extra.classList.remove('hidden');
        } else if (extra) {
          extra.classList.add('hidden');
        }
      }, 60);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadGardenIntoApp);
  } else {
    loadGardenIntoApp();
  }
})();
