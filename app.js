const STORAGE_KEY = "cuaderno_huerto_github_pages_v1";
const PLANTS_STORAGE_KEY = "cuaderno_huerto_plantas_v1";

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
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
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
  plants = savedPlants || defaultPlants.map(p => ({ ...p, personal_notes: p.personal_notes || "", photo_url: p.photo_url || "" }));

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
  select.innerHTML = '<option value="ALL">Todas las clasificaciones</option>';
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
  const cat = document.getElementById("plantCategoryFilter").value;

  return plants.filter(p => {
    if (zone !== "ALL" && p.zone !== zone) return false;
    if (cat !== "ALL" && p.category !== cat) return false;
    if (q) {
      const text = [
        p.name, p.species, p.category, p.zone, p.location_detail,
        p.status, p.sun_light, p.watering, p.care_notes, p.personal_notes || ""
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
  const terraza = plants.filter(p => p.zone === "Terraza").length;
  const jardinInv = plants.filter(p => p.zone === "Jardín de invierno").length;
  const escaleras = plants.filter(p => p.zone === "Escaleras").length;

  document.getElementById("plantStatsGrid").innerHTML = `
    <div class="stat-box">
      <div class="stat-title">Fichas de plantas</div>
      <div class="stat-num">${plants.length}</div>
      <div class="stat-desc">Catálogo de espacios y especies</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">Terraza</div>
      <div class="stat-num">${terraza}</div>
      <div class="stat-desc">Fichas en terraza</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">Jardín de invierno</div>
      <div class="stat-num">${jardinInv}</div>
      <div class="stat-desc">Fichas en jardín de invierno</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">Escaleras</div>
      <div class="stat-num">${escaleras}</div>
      <div class="stat-desc">Fichas en escaleras</div>
    </div>
  `;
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
    el.innerHTML = '<div class="stat-box">No hay plantas con los filtros actuales.</div>';
    return;
  }
  el.innerHTML = list.map(p => `
    <article class="item-card">
      <div>
        <div class="item-top">
          <div>
            <h3 class="item-title">#${p.id} · ${esc(p.name)}</h3>
            <div class="item-sub">${esc(p.species)} · ${esc(p.category)}</div>
          </div>
          <span class="pill">${esc(p.zone)}</span>
        </div>
        <div class="item-details">
          <p><strong>Ubicación detallada:</strong> ${esc(p.location_detail)}</p>
          <p><strong>Estado:</strong> ${esc(p.status)}</p>
          <p><strong>Luz:</strong> ${esc(p.sun_light)}</p>
          <p><strong>Riego:</strong> ${esc(p.watering)}</p>
          ${p.personal_notes ? `<p><strong>Mis notas:</strong> ${esc(p.personal_notes)}</p>` : ""}
        </div>
      </div>
      <div>
        <div class="item-sug">
          <p><strong>Cuidados y recomendaciones:</strong> ${esc(p.care_notes)}</p>
        </div>
        <div class="item-foot">
          <span>Fotos: ${esc(p.source_photos)}</span>
          <button class="btn btn-light" type="button" onclick="openPlantModal(${p.id})">Editar</button>
        </div>
      </div>
    </article>
  `).join("");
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
          <th>Planta / Especie</th>
          <th>Ubicación</th>
          <th>Luz y riego</th>
          <th>Cuidados</th>
          <th>Acción</th>
        </tr>
      </thead>
      <tbody>
        ${list.map(p => `
          <tr>
            <td>${p.id}</td>
            <td><strong>${esc(p.name)}</strong><br /><em>${esc(p.species)}</em><br /><small>${esc(p.category)}</small></td>
            <td><span class="pill">${esc(p.zone)}</span><br /><small>${esc(p.location_detail)}<br />Estado: ${esc(p.status)}</small></td>
            <td><small><strong>Luz:</strong> ${esc(p.sun_light)}<br /><strong>Riego:</strong> ${esc(p.watering)}</small></td>
            <td><small>${esc(p.care_notes)}${p.personal_notes ? `<br /><strong>Notas:</strong> ${esc(p.personal_notes)}` : ""}</small></td>
            <td><button class="btn btn-light" type="button" onclick="openPlantModal(${p.id})">Editar</button></td>
          </tr>
        `).join("")}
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
  const filtered = getFilteredPlants();
  document.getElementById("plantCountText").textContent = `Mostrando ${filtered.length} de ${plants.length} fichas de plantas`;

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

function openPlantModal(id) {
  const p = plants.find(x => x.id === id);
  if (!p) return;
  document.getElementById("plantEditId").value = p.id;
  document.getElementById("plantModalHeading").textContent = `Editar planta #${p.id}`;
  document.getElementById("plantModalMeta").textContent = `Fotos: ${p.source_photos}`;
  document.getElementById("plantEditName").value = p.name;
  document.getElementById("plantEditSpecies").value = p.species;
  document.getElementById("plantEditZone").value = p.zone;
  document.getElementById("plantEditDetail").value = p.location_detail || "";
  document.getElementById("plantEditCare").value = p.care_notes || "";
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

function readImageAsCompactDataUrl(file, maxSize = 240, quality = 0.78) {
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
  document.getElementById("plantCategoryFilter").addEventListener("change", renderPlants);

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
      const compactUrl = await readImageAsCompactDataUrl(file);
      document.getElementById("editPhotoUrl").value = compactUrl;
      updatePhotoPreview(compactUrl);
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
    p.zone = document.getElementById("plantEditZone").value;
    p.location_detail = document.getElementById("plantEditDetail").value.trim();
    p.care_notes = document.getElementById("plantEditCare").value.trim();
    p.personal_notes = document.getElementById("plantEditNotes").value.trim();
    savePlantsLocal();
    closePlantModal();
    renderPlants();
  });

  document.getElementById("btnReset").addEventListener("click", () => {
    if (confirm("¿Restablecer los datos originales y borrar tus cambios locales?")) {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(PLANTS_STORAGE_KEY);
      items = defaultItems.map(x => ({ ...x, personal_notes: "", photo_url: "" }));
      plants = defaultPlants.map(p => ({ ...p, personal_notes: "", photo_url: "" }));
      renderAll();
      renderPlants();
    }
  });

  document.getElementById("btnExportJson").addEventListener("click", () => {
    if (activeSection === "plants") {
      downloadFile(JSON.stringify(plants, null, 2), "cuaderno_plantas_datos.json", "application/json;charset=utf-8");
    } else {
      downloadFile(JSON.stringify(items, null, 2), "cuaderno_huerto_datos.json", "application/json;charset=utf-8");
    }
  });

  document.getElementById("btnExportCsv").addEventListener("click", () => {
    if (activeSection === "plants") {
      const cols = ["id","name","species","category","zone","location_detail","status","sun_light","watering","care_notes","source_photos","personal_notes"];
      const rows = [cols.join(",")];
      for (const r of plants) {
        rows.push(cols.map(c => `"${String(r[c] ?? "").replace(/"/g, '""')}"`).join(","));
      }
      downloadFile("\uFEFF" + rows.join("\n"), "cuaderno_plantas_datos.csv", "text/csv;charset=utf-8");
    } else {
      const cols = ["id","name","species","tag","category","brand","prod_lot","expiry","price","spacing","harvest_photo","bed_photo","care_photo","harvest_sug","comp_sug","status","source","personal_notes","photo_url"];
      const rows = [cols.join(",")];
      for (const r of items) {
        rows.push(cols.map(c => `"${String(r[c] ?? "").replace(/"/g, '""')}"`).join(","));
      }
      downloadFile("\uFEFF" + rows.join("\n"), "cuaderno_huerto_datos.csv", "text/csv;charset=utf-8");
    }
  });
}

initApp();
