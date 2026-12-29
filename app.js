const get = id => document.getElementById(id);
const dialog = get("site-dialog");
const pageSize = 7;
const alphabet = new Intl.Collator("en", { numeric: true });
let sites = [];
let regions = {};
let webSources = {};
let filtered = [];
let page = 1;
let map;
let markers;

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function normalize(value) {
  return value.toLowerCase().normalize("NFKD").replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9.]+/g, " ").trim();
}

function mapsLink(site, primary = false) {
  const link = element("a", primary ? "Open in Google Maps ↗" : "Maps ↗", primary ? "maps-main" : "maps-small");
  link.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(site.lat + "," + site.lon);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", "Open " + site.name + " in Google Maps (new tab)");
  return link;
}

function labelFor(site) {
  return site.name + ", " + site.region + " (" + site.lat + ", " + site.lon + ")";
}

function renderAtlasTables(site) {
  const section = element("section", "", "atlas-tables");
  section.append(element("h3", "Reference tables"));
  const index = site.atlasIndex;
  if (index) {
    const table = element("table", "", "atlas-index");
    table.append(element("caption", "Locality index · PDF p. " + index.page));
    const body = element("tbody");
    const temperature = index.temperature?.replace(/^([\d.–]+)(.*)$/, "$1 °C$2");
    const entries = [
      ["Locality in the atlas", index.name],
      ["Reported temperature", temperature || "Not listed"]
    ];
    for (const [label, value] of entries) {
      const row = element("tr");
      const heading = element("th", label);
      heading.scope = "row";
      row.append(heading, element("td", value));
      body.append(row);
    }
    table.append(body);
    const indexLink = element("a", "Open locality index scan ↗", "table-scan");
    indexLink.href = "assets/atlas-tables/locality-" + index.page + ".webp";
    indexLink.target = "_blank";
    indexLink.rel = "noopener noreferrer";
    section.append(table, indexLink);
  }

  const tables = site.atlasTables || [];
  if (!tables.length) {
    section.append(element("p", "This site’s profile draws on the locality index. A site-specific chemistry table is unavailable here.", "table-availability"));
    return section;
  }

  const hint = element("p", "Swipe or scroll sideways to read every column. Open the scan to zoom in.", "table-availability");
  section.append(hint);
  for (const [position, reference] of tables.entries()) {
    const details = element("details", "", "atlas-table");
    details.open = position === 0;
    const title = reference.label + " · Table " + reference.number;
    const summary = element("summary", title);
    summary.append(element("span", "PDF p. " + reference.page));
    const viewport = element("div", "", "table-viewport");
    viewport.tabIndex = 0;
    viewport.setAttribute("role", "region");
    viewport.setAttribute("aria-label", title);
    const image = element("img");
    image.src = "assets/atlas-tables/" + reference.file;
    image.alt = title + " from the Geological Survey of India’s Geothermal Atlas of India";
    image.loading = "lazy";
    viewport.append(image);

    const link = element("a", "Open table scan ↗", "table-scan");
    link.href = image.src;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    details.append(summary, viewport, link);
    section.append(details);
  }
  return section;
}

function openSite(site) {
  const profile = site.profile || {};
  const context = regions[site.context || site.region];
  const title = element("h2", site.name);
  title.id = "site-title";
  const location = element("p", site.region + " · " + site.kind, "site-location");
  const metrics = element("dl", "", "detail-metrics");
  const readings = [["Latitude, longitude", site.lat + ", " + site.lon]];
  if (site.temperature) readings.push(["Reported temperature", site.temperature + " °C"]);
  for (const [label, value] of readings) {
    const item = element("div");
    item.append(element("dt", label), element("dd", value));
    metrics.append(item);
  }
  const content = [title, location, metrics, mapsLink(site, true)];
  if (profile.about) {
    const about = element("section", "", "detail-section");
    about.append(element("h3", "About this site"), element("p", profile.about));
    content.push(about);
  }
  if (site.atlasIndex || site.atlasTables?.length) content.push(renderAtlasTables(site));
  for (const [heading, text] of [
    ["Geological origin", profile.origin],
    ["Significance", profile.significance],
    ["Historical field measurements", profile.measurement?.text],
    ["Atlas coverage", profile.coverage],
    [context?.title, context?.text],
    ["Source discrepancy", site.note]
  ]) {
    if (!text) continue;
    const section = element("section", "", "detail-section");
    section.append(element("h3", heading), element("p", text));
    content.push(section);
  }
  if (profile.online?.length) {
    const section = element("section", "", "detail-section");
    const list = element("ul", "", "online-sources");
    for (const evidence of profile.online) {
      const reference = webSources[evidence.source];
      if (!reference) continue;
      const item = element("li");
      const link = element("a", reference.label);
      link.href = reference.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      item.append(element("p", evidence.text), link);
      list.append(item);
    }
    section.append(element("h3", "Additional sources"), list);
    content.push(section);
  }
  const citations = [];
  const cite = (label, pages) => {
    if (!pages) return;
    const abbreviation = /^\d+$/.test(String(pages)) ? "p." : "pp.";
    citations.push(label + " " + abbreviation + " " + pages);
  };
  cite("Site notes", profile.pages);
  cite("Measurements", profile.measurement?.pages);
  cite("Locality index", site.indexPage);
  cite("Regional setting", context?.pages);
  const source = element("p", "Source: Coordinates from workbook row " + site.row + ". " +
    (citations.length ? "GSI’s Geothermal Atlas of India (2022), PDF " + citations.join(" · ") + "." : ""), "source-note");
  get("site-content").replaceChildren(...content, source);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if (locationHash() !== site.id) history.replaceState(null, "", "#site=" + site.id);
}

function locationHash() {
  return window.location.hash.startsWith("#site=") ? window.location.hash.slice(6) : "";
}

function openFromHash() {
  const site = sites.find(entry => entry.id === locationHash());
  if (site) openSite(site);
}

function renderList() {
  const results = get("results");
  const totalPages = Math.ceil(filtered.length / pageSize);
  get("result-count").textContent = filtered.length + (filtered.length === 1 ? " match" : " matches");
  get("pagination").hidden = totalPages <= 1;
  get("previous").disabled = page <= 1;
  get("next").disabled = page >= totalPages;
  get("page-count").textContent = "Page " + page + " of " + totalPages;
  if (!filtered.length) {
    results.replaceChildren(element("p", "No sites match. Try another name or clear the filters.", "empty"));
    return;
  }
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize).map(site => {
    const row = element("article", "", "site-row");
    const button = element("button", "", "site-open");
    button.type = "button";
    button.setAttribute("aria-label", "View " + labelFor(site));
    const facts = [site.region, site.temperature ? site.temperature + " °C" : site.kind];
    if (site.disambiguate) facts.push(site.lat + ", " + site.lon);
    if (site.note) facts.push("Source discrepancy");
    button.append(element("strong", site.name), element("span", facts.join(" · ")));
    button.addEventListener("click", () => openSite(site));
    row.append(button, mapsLink(site));
    return row;
  });
  results.replaceChildren(...rows);
}

function fitMap() {
  if (!map || !filtered.length) return;
  const bounds = L.latLngBounds(filtered.map(site => [Number(site.lat), Number(site.lon)]));
  map.fitBounds(bounds, { padding: [25, 25], maxZoom: 13 });
}

function renderMarkers() {
  get("fit-map").disabled = !filtered.length || !map;
  if (!map) return;
  markers.clearLayers();
  const locations = new Map();
  for (const site of filtered) {
    const coordinate = site.lat + "," + site.lon;
    if (!locations.has(coordinate)) locations.set(coordinate, []);
    locations.get(coordinate).push(site);
  }
  for (const group of locations.values()) {
    const first = group[0];
    const shared = group.length > 1;
    const size = first.feature ? 17 : 12;
    const marker = L.marker([Number(first.lat), Number(first.lon)], {
      icon: L.divIcon({
        className: "site-pin" + (first.feature ? " featured" : ""),
        iconSize: [size, size]
      }),
      title: shared ? "View sites at these coordinates" : labelFor(first),
      zIndexOffset: shared || first.feature ? 300 : 0
    });
    if (!shared) {
      marker.bindTooltip(element("span", first.name), { className: "site-tip", direction: "top" });
      marker.on("click", () => openSite(first));
    } else {
      const box = element("div", "", "map-popup");
      const list = element("ul");
      for (const site of group) {
        const item = element("li");
        const button = element("button", site.name);
        button.type = "button";
        button.addEventListener("click", () => openSite(site));
        item.append(button);
        list.append(item);
      }
      box.append(element("strong", "Sites at this location"), list);
      marker.bindPopup(box);
    }
    markers.addLayer(marker);
  }
}

function searchSites() {
  const query = normalize(get("search").value);
  const terms = query ? query.split(/\s+/) : [];
  const region = get("region").value;
  const kind = get("kind").value;
  get("clear").hidden = !(query || region || kind);
  filtered = sites.filter(site => (!region || site.region === region) && (!kind || site.kind === kind) &&
    terms.every(term => site.search.includes(term)));
  if (query) {
    const rank = site => site.names.includes(query) ? 0 : site.names.some(name => name.startsWith(query)) ? 1 : 2;
    filtered.sort((a, b) => rank(a) - rank(b) || alphabet.compare(a.name, b.name));
  }
  page = 1;
  renderList();
  renderMarkers();
  if (map && filtered.length) fitMap();
}

function fillSelect(id, field) {
  const values = [...new Set(sites.map(site => site[field]))].sort(alphabet.compare);
  get(id).append(...values.map(value => new Option(value, value)));
  return values.length;
}

function initMap() {
  if (!window.L) {
    get("map").hidden = true;
    get("map-message").textContent = "The interactive map is unavailable. Google Maps links are available for each site.";
    return;
  }
  map = L.map("map", { scrollWheelZoom: false, minZoom: 2, maxZoom: 19, worldCopyJump: true }).setView([23, 80], 4);
  markers = L.layerGroup().addTo(map);
  loadEnglishBasemap();
}

async function loadEnglishBasemap() {
  const message = get("map-message");
  const instruction = message.textContent;
  const unavailable = "The English basemap is unavailable. Site markers and Google Maps links remain usable.";
  try {
    if (!window.MaplibreGLLeaflet) throw new Error("Missing map renderer");
    const response = await fetch("https://tiles.openfreemap.org/styles/liberty");
    if (!response.ok) throw new Error("Basemap HTTP " + response.status);
    const style = await response.json();
    for (const layer of style.layers) {
      if (layer.layout?.["text-field"]) {
        // OpenMapTiles' legacy name_en can fall back to the local language.
        layer.layout["text-field"] = ["coalesce", ["get", "name:en"], ""];
      }
    }
    const basemap = MaplibreGLLeaflet.maplibreGL({ style, attributionControl: false }).addTo(map);
    map.attributionControl.addAttribution(
      '<a href="https://openfreemap.org/">OpenFreeMap</a> · ' +
      '<a href="https://www.openmaptiles.org/">© OpenMapTiles</a> · ' +
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>'
    );
    const renderer = basemap.getMaplibreMap();
    renderer.on("error", () => { message.textContent = unavailable; });
    renderer.on("idle", () => { message.textContent = instruction; });
  } catch {
    message.textContent = unavailable;
  }
}

async function initialize() {
  try {
    const response = await fetch("sites.json?v=atlas-tables");
    if (!response.ok) throw new Error("HTTP " + response.status);
    ({ sites, regions, webSources = {} } = await response.json());
    sites.forEach(site => {
      site.names = [site.name, ...(site.aliases || [])].map(normalize);
      const springTerms = site.kind.includes("spring") ? "hot springs" : "";
      site.search = normalize([site.name, site.region, site.kind, springTerms, ...(site.aliases || []), site.lat, site.lon].join(" "));
    });
    sites.sort((a, b) => (a.feature || Infinity) - (b.feature || Infinity) || alphabet.compare(a.name, b.name));
    const count = fillSelect("region", "region");
    fillSelect("kind", "kind");
    get("inventory").textContent = sites.length + " sites across " + count + " regions";
    let searchTimer;
    const update = () => {
      window.clearTimeout(searchTimer);
      searchSites();
    };
    get("search").addEventListener("input", () => {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(update, 100);
    });
    get("region").addEventListener("change", update);
    get("kind").addEventListener("change", update);
    get("clear").addEventListener("click", () => {
      for (const id of ["search", "region", "kind"]) get(id).value = "";
      update();
      get("search").focus();
    });
    get("previous").addEventListener("click", () => { page -= 1; renderList(); });
    get("next").addEventListener("click", () => { page += 1; renderList(); });
    get("fit-map").addEventListener("click", fitMap);
    get("close-site").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      if (locationHash()) history.replaceState(null, "", window.location.pathname + window.location.search);
    });
    window.addEventListener("hashchange", openFromHash);
    initMap();
    update();
    openFromHash();
  } catch (error) {
    get("load-error").hidden = false;
    console.error(error);
  }
}

initialize();
