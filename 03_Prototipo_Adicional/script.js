// Culiacán Participa - Prototipo 3
// Interacciones de demostración: menú, filtros, modal y tarjetas de proyectos.

const $ = (selector) => document.querySelector(selector);
const menuBtn = $("#menuBtn");
const sidebar = $("#sidebar");

menuBtn.addEventListener("click", () => {
  sidebar.classList.toggle("open");
});

document.querySelectorAll(".side-nav a").forEach(link => {
  link.addEventListener("click", () => {
    document.querySelectorAll(".side-nav a").forEach(item => item.classList.remove("active"));
    link.classList.add("active");
    sidebar.classList.remove("open");
  });
});

// El selector modifica las etiquetas y la tendencia de la gráfica.
// Las cantidades son simuladas para fines académicos.
const chartPeriods = {
  month: {
    labels: ["Jun", "Jul", "Ago", "Sep", "Oct", "Nov"],
    line: "M0 150 C55 138 65 125 120 130 S190 95 240 110 S310 68 360 82 S430 45 480 60 S550 25 600 18",
    area: "M0 150 C55 138 65 125 120 130 S190 95 240 110 S310 68 360 82 S430 45 480 60 S550 25 600 18 L600 190 L0 190Z",
    total: "12,480"
  },
  quarter: {
    labels: ["Sep", "Oct", "Nov"],
    line: "M0 135 C80 125 110 100 200 112 S310 68 400 78 S510 30 600 18",
    area: "M0 135 C80 125 110 100 200 112 S310 68 400 78 S510 30 600 18 L600 190 L0 190Z",
    total: "6,920"
  },
  year: {
    labels: ["Dic", "Feb", "Abr", "Jun", "Ago", "Oct", "Nov"],
    line: "M0 165 C60 160 70 130 130 140 S190 105 250 118 S310 85 370 91 S430 55 490 70 S550 30 600 18",
    area: "M0 165 C60 160 70 130 130 140 S190 105 250 118 S310 85 370 91 S430 55 490 70 S550 30 600 18 L600 190 L0 190Z",
    total: "24,760"
  }
};

$("#periodFilter").addEventListener("change", (event) => {
  const data = chartPeriods[event.target.value];
  $("#chartLine").setAttribute("d", data.line);
  $("#chartArea").setAttribute("d", data.area);
  $("#participationValue").textContent = data.total;
  const labels = $("#chartLabels");
  labels.innerHTML = "";
  data.labels.forEach(label => {
    const span = document.createElement("span");
    span.textContent = label;
    labels.append(span);
  });
  showToast("Vista actualizada: " + event.target.options[event.target.selectedIndex].text);
});

// Ventana informativa sobre la naturaleza de los datos.
const modal = $("#modal");
function openModal() { modal.classList.add("open"); }
function closeModal() { modal.classList.remove("open"); }
$("#infoBtn").addEventListener("click", openModal);
$("#closeModal").addEventListener("click", closeModal);
$("#acceptModal").addEventListener("click", closeModal);
modal.addEventListener("click", event => {
  if (event.target === modal) closeModal();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeModal();
});

// Botón de demostración para mostrar todos los proyectos disponibles.
$("#showAllProjects").addEventListener("click", () => {
  const grid = $("#projectGrid");
  const extraProjects = [
    {icon:"🚰", theme:"AGUA Y SERVICIOS", title:"Gestión eficiente del agua", text:"Uso responsable y seguimiento de servicios.", progress:61, style:"visual-one"},
    {icon:"📡", theme:"INNOVACIÓN", title:"Conectividad comunitaria", text:"Acceso digital en espacios comunitarios.", progress:45, style:"visual-three"},
    {icon:"♻️", theme:"SUSTENTABILIDAD", title:"Reciclaje y economía circular", text:"Promoción de prácticas sostenibles.", progress:29, style:"visual-two"}
  ];
  if (grid.dataset.expanded === "true") {
    grid.querySelectorAll(".extra-project").forEach(card => card.remove());
    grid.dataset.expanded = "false";
    $("#showAllProjects").innerHTML = 'Ver todos <span>→</span>';
    showToast("Se muestran los proyectos destacados.");
    return;
  }
  extraProjects.forEach(project => {
    const card = document.createElement("article");
    card.className = "project-card extra-project";
    const visual = document.createElement("div");
    visual.className = "project-visual " + project.style;
    const icon = document.createElement("span");
    icon.textContent = project.icon;
    const theme = document.createElement("small");
    theme.textContent = project.theme;
    visual.append(icon, theme);
    const body = document.createElement("div");
    body.className = "project-body";
    const titleRow = document.createElement("div");
    titleRow.className = "project-title";
    const title = document.createElement("h3");
    title.textContent = project.title;
    const percent = document.createElement("b");
    percent.textContent = project.progress + "%";
    titleRow.append(title, percent);
    const description = document.createElement("p");
    description.textContent = project.text;
    const progress = document.createElement("div");
    progress.className = "project-progress";
    const fill = document.createElement("i");
    fill.style.width = project.progress + "%";
    progress.append(fill);
    const note = document.createElement("small");
    note.textContent = "Avance ilustrativo";
    body.append(titleRow, description, progress, note);
    card.append(visual, body);
    grid.append(card);
  });
  grid.dataset.expanded = "true";
  $("#showAllProjects").innerHTML = 'Mostrar menos <span>↑</span>';
  showToast("Se agregaron más proyectos de ejemplo.");
});

$("#profileBtn").addEventListener("click", () => {
  showToast("Perfil de demostración · No hay sesión iniciada.");
});

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2600);
}
