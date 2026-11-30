const STORAGE_KEY = "cuaderno_huerto_github_pages_v1";
const PLANTS_STORAGE_KEY = "cuaderno_huerto_plantas_especies_v2";

let defaultItems = [];
let defaultPlants = [];
let items = [];
let plants = [];
let activeSection = "seeds";
let activeView = "cards";
let activePlantView = "cards";

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatPrice(val) {
  return typeof val === "number" ? `${val.toFixed(2).replace(".", ",")} €` : "ND";
}

function getPillClass(item) {
  if (item.status === "Revisar validez (2026.12)") return "pill pill-warn";
  if (item.category === "Granel / Tarro" || item.status === "Por identificar") return "pill pill-granel";
  return "pill";
}

function getSuitabilityPillClass(suit) {
  if (suit === "Óptima") return "pill";
  if (suit === "Buena con matices" || suit === "Por ubicar") return "pill pill-warn";
  return "pill pill-bad";
}

function saveLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (_) {}
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch (_) {
    return null;
  }
}

function savePlantsLocal() {
  try {
    localStorage.setItem(PLANTS_STORAGE_KEY, JSON.stringify(plants));
  } catch (_) {}
}

function loadPlantsLocal() {
  try {
    const raw = localStorage.getItem(PLANTS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 && Array.isArray(parsed[0].locations) ? parsed : null;
  } catch (_) {
    return null;
  }
}

async function initApp() {
  try {
    const [resItems, resPlants] = await Promise.all([
      fetch("items.json", { cache: "no-store" }),
      fetch("plants.json", { cache: "no-store" })
    ]);
    if (!resItems.ok) throw new Error("No se pudo cargar items.json");
    defaultItems = await resItems.json();
    if (resPlants.ok) {
      defaultPlants = await resPlants.json();
    }
  } catch (err) {
    document.getElementById("countText").textContent =
      "Nota: Abre este proyecto desde un servidor o GitHub Pages para cargar items.json (" + err.message + ").";
    return;
  }

  const saved = loadLocal();
  items = saved || defaultItems.map(x => ({ ...x, personal_notes: x.personal_notes || "", photo_url: x.photo_url || "" }));

  const savedPlants = loadPlantsLocal();
  plants = savedPlants || JSON.parse(JSON.stringify(defaultPlants));

  populateBrands();
  populatePlantCategories();
  bindEvents();
  renderAll();
  renderPlants();
}

function switchSection(section) {
  activeSection = section;
  const seedsMain = document.getElementById("seedsSection");
  const plantsMain = document.getElementById("plantsSection");
  const tabSeeds = document.getElementById("tabSeeds");
  const tabPlants = document.getElementById("tabPlants");

  if (section === "plants") {
    seedsMain.classList.add("hidden");
    plantsMain.classList.remove("hidden");
    tabSeeds.classList.remove("active");
    tabPlants.classList.add("active");
    renderPlants();
  } else {
    plantsMain.classList.add("hidden");
    seedsMain.classList.remove("hidden");
    tabPlants.classList.remove("active");
    tabSeeds.classList.add("active");
    renderAll();
  }
}

function populateBrands() {
  const select = document.getElementById("brandFilter");
  const prev = select.value;
  const brands = [...new Set(items.map(i => i.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  select.innerHTML = '<option value="ALL">Todas las marcas</option>';
  for (const b of brands) {
    const opt = document.createElement("option");
    opt.value = b;
    opt.textContent = b;
    if (b === prev) opt.selected = true;
    select.appendChild(opt);
  }
}

function populatePlantCategories() {
  const select = document.getElementById("plantCategoryFilter");
  const prev = select.value;
  const cats = [...new Set(plants.map(p => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  select.innerHTML = '<option value="ALL">Todos los tipos</option>';
  for (const c of cats) {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    if (c === prev) opt.selected = true;
    select.appendChild(opt);
  }
}

function getFiltered() {
  const q = document.getElementById("searchInput").value.trim().toLowerCase();
  const cat = document.getElementById("categoryFilter").value;
  const st = document.getElementById("statusFilter").value;
  const br = document.getElementById("brandFilter").value;

  return items.filter(item => {
    if (cat !== "ALL" && item.category !== cat) return false;
    if (st !== "ALL" && item.status !== st) return false;
    if (br !== "ALL" && item.brand !== br) return false;
    if (q) {
      const text = [
        item.name, item.species, item.tag, item.category, item.brand,
        item.prod_lot, item.expiry, item.spacing, item.care_photo,
        item.harvest_sug, item.comp_sug, item.bed_photo, item.personal_notes || "", item.photo_url || ""
      ].join(" ").toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });
}

function getFilteredPlants() {
  const q = document.getElementById("plantSearchInput").value.trim().toLowerCase();
  const zone = document.getElementById("plantZoneFilter").value;
  const suit = document.getElementById("plantSuitabilityFilter").value;
  const cat = document.getElementById("plantCategoryFilter").value;

  return plants.filter(p => {
    const locs = p.locations || [];
    if (zone !== "ALL" && !locs.some(l => l.zone === zone)) return false;
    if (suit !== "ALL" && p.overall_verdict !== suit && !locs.some(l => l.suitability === suit)) return false;
    if (cat !== "ALL" && p.category !== cat) return false;
    if (q) {
      const locStr = locs.map(l => `${l.zone} ${l.spot} ${l.suitability} ${l.reason}`).join(" ");
      const care = p.perfect_care || {};
      const careStr = `${care.light || ""} ${care.watering || ""} ${care.substrate || ""} ${care.maintenance || ""}`;
      const text = [
        p.name, p.species, p.category, p.status, p.overall_verdict,
        locStr, careStr, p.personal_notes || ""
      ].join(" ").toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });
}

function renderStats() {
  const semillas = items.filter(i => i.category === "Semilla").length;
  const bulbos = items.filter(i => i.category === "Bulbo").length;
  const granel = items.filter(i => i.category === "Granel / Tarro").length;
  const insumos = items.filter(i => i.category === "Insumo").length;
  const totalPrice = items.reduce((sum, i) => sum + (typeof i.price === "number" ? i.price : 0), 0);
  const countPrice = items.filter(i => typeof i.price === "number").length;

  document.getElementById("statsGrid").innerHTML = `
    <div class="stat-box">
      <div class="stat-title">Total de fichas</div>
      <div class="stat-num">${items.length}</div>
      <div class="stat-desc">${semillas} semillas · ${bulbos} bulbos</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">Granel e insumos</div>
      <div class="stat-num">${granel + insumos}</div>
      <div class="stat-desc">${granel} tarros/granel · ${insumos} insumos</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">Precios visibles</div>
      <div class="stat-num">${totalPrice.toFixed(2).replace(".", ",")} €</div>
      <div class="stat-desc">En ${countPrice} artículos (resto ND)</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">Validez 2026</div>
      <div class="stat-num">1 artículo</div>
      <div class="stat-desc">Eneldo Mammoth (2026.12)</div>
    </div>
  `;
}

function renderPlantStats() {
  const totalSpecies = plants.length;
  const optimalCount = plants.filter(p => p.overall_verdict === "Óptima").length;
  const reviewCount = plants.filter(p => p.overall_verdict === "Buena con matices" || p.overall_verdict === "Conviene reubicar").length;
  const totalSpots = plants.reduce((acc, p) => acc + (p.locations ? p.locations.length : 0), 0);

  document.getElementById("plantStatsGrid").innerHTML = `
    <div class="stat-box">
      <div class="stat-title">Tipos de planta</div>
      <div class="stat-num">${totalSpecies}</div>
      <div class="stat-desc">1 ficha única por especie/género</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">Puntos de cultivo</div>
      <div class="stat-num">${totalSpots}</div>
      <div class="stat-desc">Repartidos en 3 zonas</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">Ubicación óptima</div>
      <div class="stat-num">${optimalCount}</div>
      <div class="stat-desc">Especies en condiciones ideales</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">Con ajustes / revisar</div>
      <div class="stat-num">${reviewCount}</div>
      <div class="stat-desc">Matices de luz, riego o ubicación</div>
    </div>
  `;
}

function renderZonesOverview() {
  const activeZone = document.getElementById("plantZoneFilter").value;
  document.getElementById("btnZoneAll").classList.toggle("active", activeZone === "ALL");

  const zonesMeta = [
    {
      name: "Jardín de invierno",
      desc: "Espacio acristalado muy luminoso y protegido del frío: ideal para suculentas, cactus, cría y tropicales."
    },
    {
      name: "Terraza",
      desc: "Exterior soleado junto a muro blanco: perfecto para hibiscos y opuntias; vigilar sombra en helechos."
    },
    {
      name: "Escaleras",
      desc: "Interior con luz indirecta suave: excelente para clivia, potus y espatifilo; menos luz para cactus."
    }
  ];

  const grid = document.getElementById("zonesSummaryGrid");
  grid.innerHTML = zonesMeta.map(z => {
    const speciesInZone = plants.filter(p => (p.locations || []).some(l => l.zone === z.name));
    const isSelected = activeZone === z.name;
    return `
      <div class="zone-card ${isSelected ? "active-zone" : ""}" data-select-zone="${esc(z.name)}">
        <div class="zone-card-top">
          <span class="zone-card-title">${esc(z.name)}</span>
          <span class="pill">${speciesInZone.length} especies</span>
        </div>
        <p class="zone-card-desc">${esc(z.desc)}</p>
        <div class="zone-species-tags">
          ${speciesInZone.map(sp => `<span class="zone-mini-tag">${esc(sp.name.split("(")[0].trim())}</span>`).join("")}
        </div>
      </div>
    `;
  }).join("");

  grid.querySelectorAll("[data-select-zone]").forEach(card => {
    card.addEventListener("click", () => {
      const zName = card.getAttribute("data-select-zone");
      const sel = document.getElementById("plantZoneFilter");
      sel.value = sel.value === zName ? "ALL" : zName;
      renderPlants();
    });
  });
}

function renderCards(list) {
  const el = document.getElementById("cardsContainer");
  if (!list.length) {
    el.innerHTML = '<div class="stat-box">No hay resultados con los filtros actuales.</div>';
    return;
  }
  el.innerHTML = list.map(item => `
    <article class="item-card">
      <div>
        <div class="item-top">
          <div class="item-head-left">
            ${item.photo_url ? `<img src="${esc(item.photo_url)}" alt="${esc(item.name)}" class="item-thumb" />` : ""}
            <div>
              <h3 class="item-title">#${item.id} · ${esc(item.name)}</h3>
              <div class="item-sub">${esc(item.species)} · ${esc(item.tag)}</div>
            </div>
          </div>
          <span class="${getPillClass(item)}">${esc(item.status)}</span>
        </div>
        <div class="item-details">
          <p><strong>Categoría / Marca:</strong> ${esc(item.category)} · ${esc(item.brand)}</p>
          <p><strong>Prod./Lote:</strong> ${esc(item.prod_lot)} · <strong>Caducidad:</strong> ${esc(item.expiry)}</p>
          <p><strong>Precio:</strong> ${formatPrice(item.price)} · <strong>Bancal:</strong> ${esc(item.bed_photo)}</p>
          <p><strong>Marco/Dosis:</strong> ${esc(item.spacing)}</p>
          <p><strong>Siembra/Cuidados:</strong> ${esc(item.care_photo)}</p>
          <p><strong>Cosecha (foto):</strong> ${esc(item.harvest_photo)}</p>
          ${item.personal_notes ? `<p><strong>Mis notas:</strong> ${esc(item.personal_notes)}</p>` : ""}
        </div>
      </div>
      <div>
        <div class="item-sug">
          <p><strong>Cosecha (sug.):</strong> ${esc(item.harvest_sug)}</p>
          <p><strong>Asociaciones (sug.):</strong> ${esc(item.comp_sug)}</p>
        </div>
        <div class="item-foot">
          <span>Fuente: ${esc(item.source)}</span>
          <button class="btn btn-light" type="button" onclick="openModal(${item.id})">Editar</button>
        </div>
      </div>
    </article>
  `).join("");
}

function renderPlantCards(list) {
  const el = document.getElementById("plantCardsContainer");
  if (!list.length) {
    el.innerHTML = '<div class="stat-box">No hay especies que coincidan con los filtros actuales.</div>';
    return;
  }
  el.innerHTML = list.map(p => {
    const locs = p.locations || [];
    const care = p.perfect_care || {};
    const zonesList = [...new Set(locs.map(l => l.zone))].join(" · ");
    return `
      <article class="plant-card">
        <div>
          <div class="plant-photo-banner" onclick="openLightbox('${esc(p.photo_url)}', '${esc(p.name)} (${esc(p.species)})')">
            ${p.photo_url ? `<img src="${esc(p.photo_url)}" alt="${esc(p.name)}" loading="lazy" />` : ""}
            <div class="plant-photo-badges">
              <span class="pill pill-dark">${esc(zonesList || "Sin ubicación")}</span>
              <span class="${getSuitabilityPillClass(p.overall_verdict)}">${esc(p.overall_verdict)}</span>
            </div>
          </div>

          <div class="plant-body">
            <div class="item-top">
              <div>
                <h3 class="item-title">#${p.id} · ${esc(p.name)}</h3>
                <div class="item-sub">${esc(p.species)} · ${esc(p.category)}</div>
              </div>
              <span class="pill">${esc(p.status)}</span>
            </div>

            <!-- APARTADO DE UBICACIONES Y VALORACIÓN -->
            <div class="plant-locations-box">
              <div class="plant-section-label">Ubicaciones actuales y diagnóstico (${locs.length})</div>
              ${locs.map(l => `
                <div class="loc-item">
                  <div class="loc-item-head">
                    <span class="loc-zone-name">📍 ${esc(l.zone)} — ${esc(l.spot)}</span>
                    <span class="${getSuitabilityPillClass(l.suitability)}">${esc(l.suitability)}</span>
                  </div>
                  <p class="loc-reason">${esc(l.reason)}</p>
                </div>
              `).join("")}
            </div>

            <!-- CUIDADOS PARA QUE ESTÉ PERFECTA -->
            <div class="care-box">
              <div class="care-box-title">Cuidados para que esté perfecta</div>
              <p><strong>☀️ Luz:</strong> ${esc(care.light)}</p>
              <p><strong>💧 Riego:</strong> ${esc(care.watering)}</p>
              <p><strong>🪴 Sustrato y abono:</strong> ${esc(care.substrate)}</p>
              <p><strong>✂️ Mantenimiento:</strong> ${esc(care.maintenance)}</p>
            </div>

            ${p.personal_notes ? `<div class="item-details"><p><strong>Mis notas:</strong> ${esc(p.personal_notes)}</p></div>` : ""}
          </div>
        </div>

        <div class="plant-body" style="padding-top:0;">
          <div class="item-foot">
            <span>Toca la foto para ampliar</span>
            <button class="btn btn-light" type="button" onclick="openPlantModal(${p.id})">Editar ficha / ubicaciones</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

function renderTable(list) {
  const el = document.getElementById("tableContainer");
  if (!list.length) {
    el.innerHTML = '<div style="padding:16px;">No hay resultados con los filtros actuales.</div>';
    return;
  }
  el.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Nombre / Especie</th>
          <th>Categoría / Estado</th>
          <th>Marca / Lote / Cad.</th>
          <th>Marco y cuidados</th>
          <th>Sugerencias</th>
          <th>Acción</th>
        </tr>
      </thead>
      <tbody>
        ${list.map(item => `
          <tr>
            <td>${item.id}</td>
            <td><div style="display:flex;align-items:flex-start;">${item.photo_url ? `<img src="${esc(item.photo_url)}" alt="${esc(item.name)}" class="table-thumb" />` : ""}<div><strong>${esc(item.name)}</strong><br /><em>${esc(item.species)}</em></div></div></td>
            <td><span class="${getPillClass(item)}">${esc(item.category)}</span><br /><small>${esc(item.status)}<br />Bancal: ${esc(item.bed_photo)}</small></td>
            <td><small><strong>Marca:</strong> ${esc(item.brand)}<br /><strong>Lote:</strong> ${esc(item.prod_lot)}<br /><strong>Cad.:</strong> ${esc(item.expiry)}<br /><strong>Precio:</strong> ${formatPrice(item.price)}</small></td>
            <td><small><strong>Marco:</strong> ${esc(item.spacing)}<br /><strong>Cuidados:</strong> ${esc(item.care_photo)}<br /><strong>Cosecha (foto):</strong> ${esc(item.harvest_photo)}</small></td>
            <td><small><strong>Cosecha:</strong> ${esc(item.harvest_sug)}<br /><strong>Asociaciones:</strong> ${esc(item.comp_sug)}</small></td>
            <td><button class="btn btn-light" type="button" onclick="openModal(${item.id})">Editar</button></td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function renderPlantTable(list) {
  const el = document.getElementById("plantTableContainer");
  if (!list.length) {
    el.innerHTML = '<div style="padding:16px;">No hay plantas con los filtros actuales.</div>';
    return;
  }
  el.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Especie / Tipo</th>
          <th>Ubicaciones y diagnóstico</th>
          <th>Cuidados óptimos</th>
          <th>Acción</th>
        </tr>
      </thead>
      <tbody>
        ${list.map(p => {
          const locs = p.locations || [];
          const care = p.perfect_care || {};
          return `
            <tr>
              <td>${p.id}</td>
              <td>
                <div style="display:flex;align-items:flex-start;">
                  ${p.photo_url ? `<img src="${esc(p.photo_url)}" alt="${esc(p.name)}" class="table-thumb" onclick="openLightbox('${esc(p.photo_url)}', '${esc(p.name)}')" style="cursor:zoom-in;" />` : ""}
                  <div>
                    <strong>${esc(p.name)}</strong><br />
                    <em>${esc(p.species)}</em><br />
                    <small>${esc(p.category)} · ${esc(p.status)}</small>
                  </div>
                </div>
              </td>
              <td>
                ${locs.map(l => `
                  <div style="margin-bottom:6px;">
                    <span class="${getSuitabilityPillClass(l.suitability)}">${esc(l.zone)}: ${esc(l.suitability)}</span><br />
                    <small><strong>${esc(l.spot)}</strong> — ${esc(l.reason)}</small>
                  </div>
                `).join("")}
              </td>
              <td>
                <small>
                  <strong>Luz:</strong> ${esc(care.light)}<br />
                  <strong>Riego:</strong> ${esc(care.watering)}<br />
                  <strong>Sustrato:</strong> ${esc(care.substrate)}<br />
                  <strong>Mantenimiento:</strong> ${esc(care.maintenance)}
                  ${p.personal_notes ? `<br /><strong>Notas:</strong> ${esc(p.personal_notes)}` : ""}
                </small>
              </td>
              <td><button class="btn btn-light" type="button" onclick="openPlantModal(${p.id})">Editar</button></td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

function renderAll() {
  populateBrands();
  renderStats();
  const filtered = getFiltered();
  document.getElementById("countText").textContent = `Mostrando ${filtered.length} de ${items.length} registros`;

  const cardsEl = document.getElementById("cardsContainer");
  const tableEl = document.getElementById("tableContainer");
  if (activeView === "cards") {
    cardsEl.classList.remove("hidden");
    tableEl.classList.add("hidden");
    renderCards(filtered);
  } else {
    cardsEl.classList.add("hidden");
    tableEl.classList.remove("hidden");
    renderTable(filtered);
  }
}

function renderPlants() {
  populatePlantCategories();
  renderPlantStats();
  renderZonesOverview();
  const filtered = getFilteredPlants();
  document.getElementById("plantCountText").textContent = `Mostrando ${filtered.length} de ${plants.length} tipos de planta`;

  const cardsEl = document.getElementById("plantCardsContainer");
  const tableEl = document.getElementById("plantTableContainer");
  if (activePlantView === "cards") {
    cardsEl.classList.remove("hidden");
    tableEl.classList.add("hidden");
    renderPlantCards(filtered);
  } else {
    cardsEl.classList.add("hidden");
    tableEl.classList.remove("hidden");
    renderPlantTable(filtered);
  }
}

function openLightbox(url, caption) {
  if (!url) return;
  document.getElementById("lightboxImg").src = url;
  document.getElementById("lightboxText").textContent = caption || "";
  document.getElementById("photoLightbox").classList.remove("hidden");
}

function closeLightbox() {
  document.getElementById("photoLightbox").classList.add("hidden");
}

function openModal(id) {
  const item = items.find(i => i.id === id);
  if (!item) return;
  document.getElementById("editId").value = item.id;
  document.getElementById("modalHeading").textContent = `Editar registro #${item.id}`;
  document.getElementById("modalMeta").textContent = `Fuente: ${item.source} · Categoría: ${item.category}`;
  document.getElementById("editName").value = item.name;
  document.getElementById("editSpecies").value = item.species;
  document.getElementById("editStatus").value = item.status;
  document.getElementById("editBed").value = item.bed_photo === "ND" ? "" : item.bed_photo;
  document.getElementById("editNotes").value = item.personal_notes || "";
  const photoVal = item.photo_url || "";
  document.getElementById("editPhotoUrl").value = photoVal;
  document.getElementById("editPhotoFile").value = "";
  updatePhotoPreview(photoVal);
  document.getElementById("modalOverlay").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modalOverlay").classList.add("hidden");
}

function addLocationEditorRow(loc = { zone: "Terraza", spot: "", suitability: "Óptima", reason: "" }) {
  const container = document.getElementById("plantLocationsEditor");
  const row = document.createElement("div");
  row.className = "loc-editor-row";
  row.innerHTML = `
    <select class="form-input loc-zone-in">
      <option value="Terraza" ${loc.zone === "Terraza" ? "selected" : ""}>Terraza</option>
      <option value="Jardín de invierno" ${loc.zone === "Jardín de invierno" ? "selected" : ""}>Jardín de invierno</option>
      <option value="Escaleras" ${loc.zone === "Escaleras" ? "selected" : ""}>Escaleras</option>
    </select>
    <input type="text" class="form-input loc-spot-in" placeholder="Sitio exacto (ej. Mesa central)" value="${esc(loc.spot)}" />
    <select class="form-input loc-suit-in">
      <option value="Óptima" ${loc.suitability === "Óptima" ? "selected" : ""}>Óptima</option>
      <option value="Buena con matices" ${loc.suitability === "Buena con matices" ? "selected" : ""}>Buena con matices</option>
      <option value="Conviene reubicar" ${loc.suitability === "Conviene reubicar" ? "selected" : ""}>Conviene reubicar</option>
      <option value="Por ubicar" ${loc.suitability === "Por ubicar" ? "selected" : ""}>Por ubicar</option>
    </select>
    <button type="button" class="btn btn-light btn-del-loc">✕</button>
    <input type="text" class="form-input loc-reason-in" placeholder="Diagnóstico / motivo de esta ubicación" value="${esc(loc.reason)}" />
  `;
  row.querySelector(".btn-del-loc").addEventListener("click", () => row.remove());
  container.appendChild(row);
}

function openPlantModal(id) {
  const p = plants.find(x => x.id === id);
  if (!p) return;
  document.getElementById("plantEditId").value = p.id;
  document.getElementById("plantModalHeading").textContent = `Editar ficha #${p.id} · ${p.name}`;
  document.getElementById("plantModalMeta").textContent = `Tipo: ${p.category}`;
  document.getElementById("plantEditName").value = p.name;
  document.getElementById("plantEditSpecies").value = p.species;
  document.getElementById("plantEditStatus").value = p.status || "";
  document.getElementById("plantEditVerdict").value = p.overall_verdict || "Óptima";
  document.getElementById("plantEditPhoto").value = p.photo_url || "";
  document.getElementById("plantEditPhotoFile").value = "";

  const locContainer = document.getElementById("plantLocationsEditor");
  locContainer.innerHTML = "";
  (p.locations || []).forEach(l => addLocationEditorRow(l));

  const care = p.perfect_care || {};
  document.getElementById("plantEditLight").value = care.light || "";
  document.getElementById("plantEditWater").value = care.watering || "";
  document.getElementById("plantEditSubstrate").value = care.substrate || "";
  document.getElementById("plantEditMaint").value = care.maintenance || "";
  document.getElementById("plantEditNotes").value = p.personal_notes || "";
  document.getElementById("plantModalOverlay").classList.remove("hidden");
}

function closePlantModal() {
  document.getElementById("plantModalOverlay").classList.add("hidden");
}

function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function updatePhotoPreview(url) {
  const wrap = document.getElementById("photoPreviewWrap");
  const img = document.getElementById("photoPreviewImg");
  if (url && url.trim()) {
    img.src = url.trim();
    wrap.classList.remove("hidden");
  } else {
    img.src = "";
    wrap.classList.add("hidden");
  }
}

function readImageAsCompactDataUrl(file, maxSize = 480, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || 1) * scale));
        const h = Math.max(1, Math.round((img.height || 1) * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function bindEvents() {
  document.getElementById("tabSeeds").addEventListener("click", () => switchSection("seeds"));
  document.getElementById("tabPlants").addEventListener("click", () => switchSection("plants"));

  document.getElementById("searchInput").addEventListener("input", renderAll);
  document.getElementById("categoryFilter").addEventListener("change", renderAll);
  document.getElementById("statusFilter").addEventListener("change", renderAll);
  document.getElementById("brandFilter").addEventListener("change", renderAll);

  document.getElementById("plantSearchInput").addEventListener("input", renderPlants);
  document.getElementById("plantZoneFilter").addEventListener("change", renderPlants);
  document.getElementById("plantSuitabilityFilter").addEventListener("change", renderPlants);
  document.getElementById("plantCategoryFilter").addEventListener("change", renderPlants);

  document.getElementById("btnZoneAll").addEventListener("click", () => {
    document.getElementById("plantZoneFilter").value = "ALL";
    renderPlants();
  });

  document.getElementById("btnCards").addEventListener("click", () => {
    activeView = "cards";
    document.getElementById("btnCards").classList.add("active");
    document.getElementById("btnTable").classList.remove("active");
    renderAll();
  });

  document.getElementById("btnTable").addEventListener("click", () => {
    activeView = "table";
    document.getElementById("btnTable").classList.add("active");
    document.getElementById("btnCards").classList.remove("active");
    renderAll();
  });

  document.getElementById("btnPlantCards").addEventListener("click", () => {
    activePlantView = "cards";
    document.getElementById("btnPlantCards").classList.add("active");
    document.getElementById("btnPlantTable").classList.remove("active");
    renderPlants();
  });

  document.getElementById("btnPlantTable").addEventListener("click", () => {
    activePlantView = "table";
    document.getElementById("btnPlantTable").classList.add("active");
    document.getElementById("btnPlantCards").classList.remove("active");
    renderPlants();
  });

  document.getElementById("btnClear").addEventListener("click", () => {
    document.getElementById("searchInput").value = "";
    document.getElementById("categoryFilter").value = "ALL";
    document.getElementById("statusFilter").value = "ALL";
    document.getElementById("brandFilter").value = "ALL";
    renderAll();
  });

  document.getElementById("btnPlantClear").addEventListener("click", () => {
    document.getElementById("plantSearchInput").value = "";
    document.getElementById("plantZoneFilter").value = "ALL";
    document.getElementById("plantSuitabilityFilter").value = "ALL";
    document.getElementById("plantCategoryFilter").value = "ALL";
    renderPlants();
  });

  document.querySelectorAll("[data-quick-status]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.getElementById("statusFilter").value = btn.getAttribute("data-quick-status");
      renderAll();
    });
  });

  document.getElementById("editPhotoUrl").addEventListener("input", e => {
    updatePhotoPreview(e.target.value);
  });

  document.getElementById("editPhotoFile").addEventListener("change", async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const compactUrl = await readImageAsCompactDataUrl(file, 260, 0.78);
      document.getElementById("editPhotoUrl").value = compactUrl;
      updatePhotoPreview(compactUrl);
    } catch (_) {}
  });

  document.getElementById("plantEditPhotoFile").addEventListener("change", async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const compactUrl = await readImageAsCompactDataUrl(file, 540, 0.82);
      document.getElementById("plantEditPhoto").value = compactUrl;
    } catch (_) {}
  });

  document.getElementById("btnRemovePhoto").addEventListener("click", () => {
    document.getElementById("editPhotoUrl").value = "";
    document.getElementById("editPhotoFile").value = "";
    updatePhotoPreview("");
  });

  document.getElementById("btnCancelModal").addEventListener("click", closeModal);
  document.getElementById("modalOverlay").addEventListener("click", e => {
    if (e.target.id === "modalOverlay") closeModal();
  });

  document.getElementById("editForm").addEventListener("submit", e => {
    e.preventDefault();
    const id = Number(document.getElementById("editId").value);
    const item = items.find(i => i.id === id);
    if (!item) return;
    item.name = document.getElementById("editName").value.trim() || item.name;
    item.species = document.getElementById("editSpecies").value.trim() || item.species;
    item.status = document.getElementById("editStatus").value;
    const bed = document.getElementById("editBed").value.trim();
    item.bed_photo = bed || "ND";
    item.personal_notes = document.getElementById("editNotes").value.trim();
    item.photo_url = document.getElementById("editPhotoUrl").value.trim();
    saveLocal();
    closeModal();
    renderAll();
  });

  document.getElementById("btnAddPlantLoc").addEventListener("click", () => addLocationEditorRow());
  document.getElementById("btnCancelPlantModal").addEventListener("click", closePlantModal);
  document.getElementById("plantModalOverlay").addEventListener("click", e => {
    if (e.target.id === "plantModalOverlay") closePlantModal();
  });

  document.getElementById("plantEditForm").addEventListener("submit", e => {
    e.preventDefault();
    const id = Number(document.getElementById("plantEditId").value);
    const p = plants.find(x => x.id === id);
    if (!p) return;
    p.name = document.getElementById("plantEditName").value.trim() || p.name;
    p.species = document.getElementById("plantEditSpecies").value.trim() || p.species;
    p.status = document.getElementById("plantEditStatus").value.trim() || p.status;
    p.overall_verdict = document.getElementById("plantEditVerdict").value;
    p.photo_url = document.getElementById("plantEditPhoto").value.trim();

    const rows = document.querySelectorAll("#plantLocationsEditor .loc-editor-row");
    const newLocs = [];
    rows.forEach(r => {
      const spot = r.querySelector(".loc-spot-in").value.trim();
      const reason = r.querySelector(".loc-reason-in").value.trim();
      if (spot || reason) {
        newLocs.push({
          zone: r.querySelector(".loc-zone-in").value,
          spot: spot || "Ubicación sin detallar",
          suitability: r.querySelector(".loc-suit-in").value,
          reason: reason
        });
      }
    });
    if (newLocs.length > 0) p.locations = newLocs;

    p.perfect_care = {
      light: document.getElementById("plantEditLight").value.trim(),
      watering: document.getElementById("plantEditWater").value.trim(),
      substrate: document.getElementById("plantEditSubstrate").value.trim(),
      maintenance: document.getElementById("plantEditMaint").value.trim()
    };
    p.personal_notes = document.getElementById("plantEditNotes").value.trim();

    savePlantsLocal();
    closePlantModal();
    renderPlants();
  });

  document.getElementById("btnCloseLightbox").addEventListener("click", closeLightbox);
  document.getElementById("photoLightbox").addEventListener("click", e => {
    if (e.target.id === "photoLightbox") closeLightbox();
  });

  document.getElementById("btnReset").addEventListener("click", () => {
    if (confirm("¿Restablecer los datos originales y borrar tus cambios locales?")) {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(PLANTS_STORAGE_KEY);
      items = defaultItems.map(x => ({ ...x, personal_notes: "", photo_url: "" }));
      plants = JSON.parse(JSON.stringify(defaultPlants));
      renderAll();
      renderPlants();
    }
  });

  document.getElementById("btnExportJson").addEventListener("click", () => {
    if (activeSection === "plants") {
      downloadFile(JSON.stringify(plants, null, 2), "cuaderno_plantas_especies.json", "application/json;charset=utf-8");
    } else {
      downloadFile(JSON.stringify(items, null, 2), "cuaderno_huerto_datos.json", "application/json;charset=utf-8");
    }
  });

  document.getElementById("btnExportCsv").addEventListener("click", () => {
    if (activeSection === "plants") {
      const cols = ["id","name","species","category","status","overall_verdict","ubicaciones","luz","riego","sustrato","mantenimiento","personal_notes"];
      const rows = [cols.join(",")];
      for (const r of plants) {
        const locs = (r.locations || []).map(l => `${l.zone} (${l.spot}): ${l.suitability} - ${l.reason}`).join(" | ");
        const care = r.perfect_care || {};
        const vals = [r.id, r.name, r.species, r.category, r.status, r.overall_verdict, locs, care.light, care.watering, care.substrate, care.maintenance, r.personal_notes];
        rows.push(vals.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));
      }
      downloadFile("﻿" + rows.join("\n"), "cuaderno_plantas_especies.csv", "text/csv;charset=utf-8");
    } else {
      const cols = ["id","name","species","tag","category","brand","prod_lot","expiry","price","spacing","harvest_photo","bed_photo","care_photo","harvest_sug","comp_sug","status","source","personal_notes","photo_url"];
      const rows = [cols.join(",")];
      for (const r of items) {
        rows.push(cols.map(c => `"${String(r[c] ?? "").replace(/"/g, '""')}"`).join(","));
      }
      downloadFile("﻿" + rows.join("\n"), "cuaderno_huerto_datos.csv", "text/csv;charset=utf-8");
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initApp();
});
