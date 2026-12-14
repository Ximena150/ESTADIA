// Culiacán Participa - Prototipo 2
// Este prototipo utiliza localStorage: la información se conserva en el mismo navegador.

const $ = (selector) => document.querySelector(selector);
const STORAGE_REPORTS = "cp_prototipo2_reportes";
const STORAGE_PROPOSALS = "cp_prototipo2_propuestas";

function readStorage(key) {
  try { return JSON.parse(localStorage.getItem(key)) || []; }
  catch { return []; }
}
function saveStorage(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}
function createFolio() {
  return "CP-" + Math.floor(100000 + Math.random() * 900000);
}
function showMessage(element, message, type = "success") {
  element.textContent = message;
  element.className = "form-message " + type;
}
function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2800);
}

// Menú adaptable para celulares.
$("#menuToggle").addEventListener("click", () => {
  const nav = $("#mainNav");
  const isOpen = nav.classList.toggle("open");
  $("#menuToggle").setAttribute("aria-expanded", String(isOpen));
});
$("#mainNav").querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    $("#mainNav").classList.remove("open");
    $("#menuToggle").setAttribute("aria-expanded", "false");
  });
});

// Registrar un reporte ciudadano.
$("#reportForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const report = {
    folio: createFolio(),
    category: $("#reportCategory").value,
    location: $("#reportLocation").value.trim(),
    description: $("#reportDescription").value.trim(),
    contact: $("#reportContact").value.trim(),
    status: "Recibido",
    date: new Date().toLocaleDateString("es-MX")
  };

  if (!report.category || !report.location || !report.description) {
    showMessage($("#reportMessage"), "Completa todos los campos obligatorios.", "error");
    return;
  }

  const reports = readStorage(STORAGE_REPORTS);
  reports.unshift(report);
  saveStorage(STORAGE_REPORTS, reports);
  showMessage($("#reportMessage"), `¡Reporte registrado! Tu número de folio es ${report.folio}. Guárdalo para consultar su seguimiento.`);
  $("#trackingCode").value = report.folio;
  $("#reportForm").reset();
  showToast("Tu reporte se guardó correctamente.");
});

// Publicar una propuesta ciudadana.
$("#proposalForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const proposal = {
    title: $("#proposalTitle").value.trim(),
    category: $("#proposalCategory").value,
    description: $("#proposalDescription").value.trim(),
    date: new Date().toLocaleDateString("es-MX")
  };

  if (!proposal.title || !proposal.category || !proposal.description) {
    showMessage($("#proposalMessage"), "Completa todos los campos obligatorios.", "error");
    return;
  }

  const proposals = readStorage(STORAGE_PROPOSALS);
  proposals.unshift(proposal);
  saveStorage(STORAGE_PROPOSALS, proposals);
  renderProposals();
  $("#proposalForm").reset();
  showMessage($("#proposalMessage"), "¡Gracias por compartir tu idea! Ya aparece en propuestas ciudadanas.");
  showToast("Propuesta publicada.");
});

function renderProposals() {
  const feed = $("#proposalFeed");
  const examples = [
    {tag:"ESPACIOS PÚBLICOS", title:"Recuperar los parques de nuestra colonia", description:"Organizar jornadas vecinales para limpiar, reforestar y cuidar las áreas verdes.", date:"Ejemplo de propuesta"},
    {tag:"MOVILIDAD", title:"Más cruces peatonales seguros", description:"Mejorar la señalización y los cruces cerca de escuelas y zonas concurridas.", date:"Ejemplo de propuesta"}
  ];
  const proposals = readStorage(STORAGE_PROPOSALS);
  feed.innerHTML = "";

  [...proposals.map(p => ({...p, date: "Publicada el " + p.date})), ...examples].forEach(p => {
    const card = document.createElement("article");
    card.className = "proposal-card";
    const tag = document.createElement("span");
    tag.className = "proposal-tag";
    tag.textContent = p.category || p.tag;
    const title = document.createElement("h3");
    title.textContent = p.title;
    const description = document.createElement("p");
    description.textContent = p.description;
    const meta = document.createElement("div");
    meta.className = "proposal-meta";
    meta.textContent = "Comunidad · " + p.date;
    card.append(tag, title, description, meta);
    feed.append(card);
  });
}

// Consultar el estado de un reporte mediante su folio.
$("#trackingForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const code = $("#trackingCode").value.trim().toUpperCase();
  const report = readStorage(STORAGE_REPORTS).find(item => item.folio === code);
  const result = $("#trackingResult");

  if (!report) {
    result.textContent = "No encontramos ese folio en este navegador. Verifica que esté escrito correctamente.";
    return;
  }

  result.innerHTML = "";
  const title = document.createElement("strong");
  title.textContent = "Reporte " + report.folio;
  const details = document.createElement("div");
  details.textContent = `${report.category} · ${report.location}`;
  const status = document.createElement("div");
  status.textContent = "Estado: " + report.status;
  const date = document.createElement("div");
  date.textContent = "Fecha de registro: " + report.date;
  result.append(title, details, status, date);
});

// Mostrar las propuestas guardadas al abrir o recargar la página.
renderProposals();
