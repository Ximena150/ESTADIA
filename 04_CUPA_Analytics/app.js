let rows = [];
let headers = [];
let chart = null;
let currentFileName = "Datos de demostración";
const $ = id => document.getElementById(id);
const palette = ["#209b63", "#df4851", "#1689b5", "#8052a0", "#e78425", "#69b98b", "#e17b82", "#69b4d0", "#a58abd"];

$("fileInput").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
    const sheetName = workbook.SheetNames[0];
    const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: "" });
    if (matrix.length < 2) throw new Error("La primera hoja no contiene encabezados y registros suficientes.");
    headers = makeUniqueHeaders(matrix[0]);
    rows = matrix.slice(1).filter(row => row.some(value => value !== "")).map(row => {
      const record = {};
      headers.forEach((header, index) => record[header] = normalizeCell(row[index] ?? ""));
      return record;
    });
    if (!rows.length) throw new Error("No se encontraron registros debajo de los encabezados.");
    currentFileName = file.name;
    $("fileNote").textContent = `Archivo cargado: ${file.name} · Hoja: ${sheetName}`;
    $("notice").textContent = "Archivo importado. Elige la variable y la categoría para obtener un análisis enfocado.";
    renderAll();
  } catch (error) {
    $("notice").textContent = "No fue posible procesar el archivo: " + error.message;
  }
});

function makeUniqueHeaders(raw) {
  const seen = new Map();
  return raw.map((value, index) => {
    let name = String(value ?? "").trim() || `Columna ${index + 1}`;
    const count = (seen.get(name) || 0) + 1;
    seen.set(name, count);
    return count > 1 ? `${name} (${count})` : name;
  });
}
function normalizeCell(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toLocaleDateString("es-MX");
  return value;
}
function isNumeric(value) {
  if (value === "" || value === null || value === undefined || typeof value === "boolean") return false;
  return Number.isFinite(typeof value === "number" ? value : Number(String(value).replace(/[$,%\s,]/g, "")));
}
function numericValue(value) { return typeof value === "number" ? value : Number(String(value).replace(/[$,%\s,]/g, "")); }
function numericHeaders() { return headers.filter(header => rows.some(row => isNumeric(row[header]))); }
function categoryHeaders() {
  const numeric = new Set(numericHeaders());
  return headers.filter(header => !numeric.has(header));
}
function renderAll() {
  const numeric = numericHeaders();
  const missing = rows.reduce((sum, row) => sum + headers.filter(header => row[header] === "" || row[header] === null).length, 0);
  $("totalRows").textContent = rows.length.toLocaleString("es-MX");
  $("totalCols").textContent = headers.length;
  $("missingValues").textContent = missing.toLocaleString("es-MX");
  $("numericCols").textContent = numeric.length;
  renderTable();
  fillSelectors(numeric);
  updateChart();
  renderReport();
  $("exportExcelBtn").disabled = false;
  $("pdfBtn").disabled = false;
  $("copyBtn").disabled = false;
  $("generateExecutiveBtn").disabled = !$("aiConsent").checked;
  $("aiStatus").textContent = "Base lista. Marca la autorización para habilitar la generación.";
}
function renderTable() {
  const visible = rows.slice(0, 12);
  const head = headers.map(header => `<th>${escapeHtml(header)}</th>`).join("");
  const body = visible.map(row => `<tr>${headers.map(header => `<td>${escapeHtml(String(row[header] ?? ""))}</td>`).join("")}</tr>`).join("");
  $("tableWrap").innerHTML = `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}
function fillSelectors(numeric) {
  const categories = categoryHeaders();
  const categorySelect = $("categorySelect");
  const valueSelect = $("valueSelect");
  categorySelect.innerHTML = (categories.length ? categories : headers).map(header => `<option value="${escapeAttr(header)}">${escapeHtml(header)}</option>`).join("");
  valueSelect.innerHTML = numeric.map(header => `<option value="${escapeAttr(header)}">${escapeHtml(header)}</option>`).join("");
  categorySelect.disabled = false;
  valueSelect.disabled = numeric.length === 0;
  $("chartEmpty").style.display = numeric.length ? "none" : "block";
}
function getGroupedData(category, field) {
  const grouped = new Map();
  rows.forEach(row => {
    const label = String(row[category] ?? "Sin dato").trim() || "Sin dato";
    if (!isNumeric(row[field])) return;
    grouped.set(label, (grouped.get(label) || 0) + numericValue(row[field]));
  });
  return [...grouped.entries()].sort((a, b) => b[1] - a[1]);
}
function getGroupedDataInSourceOrder(category, field) {
  const grouped = new Map();
  rows.forEach(row => {
    const label = String(row[category] ?? "Sin dato").trim() || "Sin dato";
    if (!isNumeric(row[field])) return;
    grouped.set(label, (grouped.get(label) || 0) + numericValue(row[field]));
  });
  return [...grouped.entries()];
}
function chartInterpretationHtml() {
  if (!rows.length || !$("valueSelect").value) return "";
  const category = $("categorySelect").value;
  const field = $("valueSelect").value;
  const type = $("chartType").value;
  const all = type === "line" ? getGroupedDataInSourceOrder(category, field) : getGroupedData(category, field);
  const plotted = all.slice(0, 12);
  if (!plotted.length) return "<h3>Interpretación de la gráfica</h3><p>No hay suficientes valores numéricos para interpretar la visualización.</p>";
  const total = plotted.reduce((sum, item) => sum + item[1], 0);
  const sorted = [...plotted].sort((a,b) => b[1] - a[1]);
  const highest = sorted[0], lowest = sorted[sorted.length - 1];
  const difference = highest[1] - lowest[1];
  const share = total !== 0 ? highest[1] / total * 100 : null;
  const typeName = type === "bar" ? "barras" : type === "line" ? "líneas" : "circular";
  let html = `<h3>7. Interpretación específica de la gráfica</h3>`;
  html += `<p>La gráfica de <strong>${typeName}</strong> representa la suma de la variable <strong>«${escapeHtml(field)}»</strong>, agrupada por <strong>«${escapeHtml(category)}»</strong>. Se muestran ${plotted.length} categorías${all.length > plotted.length ? ` de ${all.length} categorías disponibles; se presentan las primeras 12` : ""}. Los valores corresponden a la suma de los registros válidos de cada categoría.</p>`;
  if (type === "pie") {
    html += `<p>En la distribución representada, <strong>${escapeHtml(highest[0])}</strong> tiene la mayor participación, con ${formatNumber(highest[1])}${share !== null ? `, equivalente al ${formatNumber(share)}% del total de las categorías mostradas` : ""}. La categoría con menor valor es <strong>${escapeHtml(lowest[0])}</strong>, con ${formatNumber(lowest[1])}. Esta gráfica permite observar cómo se reparte el total entre las categorías; no demuestra por sí misma las causas de esa distribución.</p>`;
  } else if (type === "bar") {
    html += `<p>La barra más alta corresponde a <strong>${escapeHtml(highest[0])}</strong>, con ${formatNumber(highest[1])}. La barra más baja corresponde a <strong>${escapeHtml(lowest[0])}</strong>, con ${formatNumber(lowest[1])}. La diferencia entre ambas es de <strong>${formatNumber(difference)}</strong>. Esta comparación identifica las categorías con valores acumulados mayores y menores dentro de los datos cargados.</p>`;
  } else {
    const changes = [];
    for (let i=1; i<plotted.length; i++) {
      const prev = plotted[i-1], curr = plotted[i];
      changes.push({from:prev[0],to:curr[0],delta:curr[1]-prev[1]});
    }
    const rises = changes.filter(c=>c.delta>0).length;
    const falls = changes.filter(c=>c.delta<0).length;
    const largestChange = [...changes].sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))[0];
    html += `<p>La línea conecta las categorías en el mismo orden en que aparecen por primera vez en el archivo. Entre las categorías mostradas se observan ${rises} incrementos y ${falls} disminuciones consecutivas. `;
    if (largestChange) html += `La mayor variación absoluta ocurre entre <strong>${escapeHtml(largestChange.from)}</strong> y <strong>${escapeHtml(largestChange.to)}</strong>, con un cambio de ${formatNumber(Math.abs(largestChange.delta))} ${largestChange.delta >= 0 ? "unidades de aumento" : "unidades de disminución"}.`;
    html += `</p><p><strong>Precaución:</strong> esta secuencia solo puede interpretarse como evolución temporal si «${escapeHtml(category)}» contiene periodos (por ejemplo, meses o años) y está ordenada cronológicamente. Si representa municipios, colonias u otras categorías, la línea solo conecta categorías en el orden del archivo y no debe leerse como una tendencia en el tiempo.</p>`;
  }
  html += `<p><strong>Lectura para la toma de decisiones:</strong> los resultados permiten identificar dónde se concentra el valor de «${escapeHtml(field)}» y qué categorías conviene revisar con mayor detalle. Antes de atribuir causas o proponer acciones, se debe considerar el periodo, la cobertura, la unidad de medida y el contexto de la información.</p>`;
  return html;
}

function updateChart() {
  if (!rows.length || !$("valueSelect").value) {
    if (chart) chart.destroy();
    $("chartEmpty").style.display = "block";
    return;
  }
  const category = $("categorySelect").value;
  const field = $("valueSelect").value;
  const type = $("chartType").value;
  // Para líneas conservamos el orden en que aparecen las categorías en el archivo.
  // Para barras y circular ordenamos de mayor a menor para facilitar la comparación.
  const grouped = getGroupedData(category, field);
  const entries = (type === "line" ? getGroupedDataInSourceOrder(category, field) : grouped).slice(0, 12);
  if (chart) chart.destroy();
  $("chartEmpty").style.display = entries.length ? "none" : "block";
  if (!entries.length) return;
  chart = new Chart($("dataChart"), {
    type,
    data: { labels: entries.map(item => item[0]), datasets: [{ label: `Suma de ${field}`, data: entries.map(item => item[1]), backgroundColor: entries.map((_, index) => palette[index % palette.length]), borderColor: type === "line" ? "#209b63" : "#ffffff", borderWidth: type === "line" ? 2 : 1, borderRadius: type === "bar" ? 5 : 0, tension: .25, fill: false }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: type === "pie" }, tooltip: { callbacks: { label: context => `${context.dataset.label}: ${formatNumber(context.raw)}` } } }, scales: type === "pie" ? {} : { y: { beginAtZero: true, grid: { color: "#edf1f0" } }, x: { grid: { display: false } } } }
  });
}
function renderReport() {
  if (!rows.length) return;
  const numeric = numericHeaders();
  const categories = categoryHeaders();
  const totalCells = rows.length * headers.length;
  const missing = rows.reduce((sum, row) => sum + headers.filter(header => row[header] === "" || row[header] === null).length, 0);
  const completeness = totalCells ? ((totalCells - missing) / totalCells) * 100 : 0;
  const category = $("categorySelect").value || headers[0];
  const field = $("valueSelect").value;
  let html = `<h3>1. Alcance del archivo</h3><p>Se analizó el archivo <strong>${escapeHtml(currentFileName)}</strong>. La tabla contiene <strong>${formatNumber(rows.length)} registros</strong> y <strong>${headers.length} columnas</strong>. Los campos identificados son: ${headers.map(escapeHtml).join(", ")}.</p>`;
  html += `<h3>2. Calidad y cobertura de los datos</h3><p>Se detectaron <strong>${formatNumber(missing)} celdas vacías</strong> de ${formatNumber(totalCells)} celdas revisadas; esto equivale a una completitud aproximada de <strong>${formatNumber(completeness)}%</strong>. ${missing ? "Los registros incompletos pueden afectar los resultados de las variables en las que faltan valores; conviene revisar esas columnas antes de publicar conclusiones." : "No se detectaron celdas vacías en la tabla importada."}</p>`;
  if (!field) {
    html += `<h3>3. Descripción de la información</h3><p>No se detectaron columnas numéricas con valores interpretables. El archivo puede explorarse por sus categorías, pero para calcular totales, promedios o variaciones se requiere una columna cuantitativa.</p>`;
  } else {
    const values = rows.filter(row => isNumeric(row[field])).map(row => numericValue(row[field]));
    const total = values.reduce((sum, value) => sum + value, 0);
    const average = total / values.length;
    const max = Math.max(...values), min = Math.min(...values);
    const groups = getGroupedData(category, field);
    const top = groups[0];
    const bottom = groups[groups.length - 1];
    const validPct = rows.length ? values.length / rows.length * 100 : 0;
    html += `<h3>3. Análisis de la variable «${escapeHtml(field)}»</h3><p>El análisis se centra en <strong>${escapeHtml(field)}</strong>, agrupada por <strong>${escapeHtml(category)}</strong>. Se encontraron ${formatNumber(values.length)} registros con un valor numérico válido para esta variable, equivalente al ${formatNumber(validPct)}% de las filas.</p>`;
    html += `<ul><li><strong>Suma de los valores:</strong> ${formatNumber(total)}.</li><li><strong>Promedio por registro válido:</strong> ${formatNumber(average)}.</li><li><strong>Valor máximo observado:</strong> ${formatNumber(max)}.</li><li><strong>Valor mínimo observado:</strong> ${formatNumber(min)}.</li><li><strong>Categorías con datos:</strong> ${formatNumber(groups.length)}.</li></ul>`;
    if (top) {
      const topShare = total !== 0 ? top[1] / total * 100 : null;
      html += `<h3>4. Comparación por «${escapeHtml(category)}»</h3><p>La categoría con el mayor acumulado es <strong>${escapeHtml(top[0])}</strong>, con ${formatNumber(top[1])} en la variable analizada${topShare !== null ? ` (aproximadamente ${formatNumber(topShare)}% de la suma agrupada)` : ""}.`;
      if (bottom && groups.length > 1) html += ` La categoría con el menor acumulado es <strong>${escapeHtml(bottom[0])}</strong>, con ${formatNumber(bottom[1])}.`;
      html += `</p>`;
      const topThree = groups.slice(0, 3);
      html += `<p><strong>Mayores acumulados:</strong> ${topThree.map(([label, value]) => `${escapeHtml(label)} (${formatNumber(value)})`).join("; ")}.</p>`;
    }
    html += `<h3>5. Interpretación y límites</h3><p>En esta base, los valores de «${escapeHtml(field)}» se distribuyen entre ${formatNumber(groups.length)} categorías de «${escapeHtml(category)}». ${top ? `«${escapeHtml(top[0])}» presenta el acumulado más alto dentro del archivo.` : "No fue posible establecer una categoría predominante."} Este resultado describe únicamente los registros cargados: por sí solo no explica las causas de las diferencias ni permite afirmar que exista una tendencia temporal, una relación causal o una situación representativa de toda la población.</p>`;
  }
  html += `<h3>${field ? "6" : "4"}. Recomendaciones para revisar el resultado</h3><p>Confirmar qué unidad representa la variable numérica (personas, casos, pesos, porcentajes u otra); verificar que los registros correspondan al mismo periodo y ámbito geográfico; revisar valores vacíos o duplicados; y comparar con otra base o periodo equivalente antes de emitir conclusiones institucionales.</p>`;
  html += `<p class="report-footnote"><strong>Metodología:</strong> resumen descriptivo calculado localmente a partir de los datos importados. Los acumulados y promedios se deben interpretar según el significado real de la columna seleccionada.</p>`;
  html += chartInterpretationHtml();
  $("reportText").innerHTML = html;
}
function formatNumber(value) { return Number(value).toLocaleString("es-MX", { maximumFractionDigits: 2 }); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char])); }
function escapeAttr(value) { return escapeHtml(value); }
["categorySelect", "valueSelect", "chartType"].forEach(id => $(id).addEventListener("change", () => { updateChart(); renderReport(); }));

$("demoBtn").addEventListener("click", () => {
  headers = ["Mes", "Municipio", "Incidentes", "Año"];
  rows = [
    { Mes: "Enero", Municipio: "Culiacán", Incidentes: 120, Año: 2026 }, { Mes: "Febrero", Municipio: "Culiacán", Incidentes: 95, Año: 2026 },
    { Mes: "Marzo", Municipio: "Culiacán", Incidentes: 148, Año: 2026 }, { Mes: "Abril", Municipio: "Culiacán", Incidentes: 132, Año: 2026 },
    { Mes: "Mayo", Municipio: "Culiacán", Incidentes: 110, Año: 2026 }, { Mes: "Enero", Municipio: "Navolato", Incidentes: 42, Año: 2026 },
    { Mes: "Febrero", Municipio: "Navolato", Incidentes: 38, Año: 2026 }, { Mes: "Marzo", Municipio: "Navolato", Incidentes: 57, Año: 2026 },
    { Mes: "Abril", Municipio: "Navolato", Incidentes: 49, Año: 2026 }, { Mes: "Mayo", Municipio: "Navolato", Incidentes: 44, Año: 2026 }
  ];
  currentFileName = "Datos de demostración";
  $("fileNote").textContent = "Datos de demostración cargados.";
  $("notice").textContent = "Información ficticia para probar las funciones; no representa estadísticas oficiales.";
  renderAll();
});
$("exportExcelBtn").addEventListener("click", () => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Datos analizados");
  XLSX.writeFile(workbook, "CUPA_datos_analizados.xlsx");
});
$("pdfBtn").addEventListener("click", () => {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  doc.setFont("helvetica", "bold"); doc.setFontSize(17); doc.setTextColor(32, 155, 99); doc.text("CUPA Analytics", 15, 18);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(75, 85, 85); doc.text("Culiacán Participa · Reporte de análisis", 15, 25);
  doc.setDrawColor(32, 155, 99); doc.line(15, 30, 195, 30);
  const text = $("reportText").innerText;
  const lines = doc.splitTextToSize(text, 180);
  let y = 39;
  lines.forEach(line => { if (y > 280) { doc.addPage(); y = 18; } doc.text(line, 15, y); y += 5.5; });
  doc.save("CUPA_Reporte_Analitico.pdf");
});
$("copyBtn").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("reportText").innerText); $("copyBtn").textContent = "Texto copiado"; setTimeout(() => $("copyBtn").textContent = "Copiar texto", 1600); }
  catch { $("notice").textContent = "No se pudo copiar automáticamente. Puedes seleccionar el texto del reporte y copiarlo manualmente."; }
});


// ================= V4: INFORME EJECUTIVO CON IA =================
let latestExecutiveReport = "";
let latestExecutiveChartImage = null;

$("aiConsent").addEventListener("change", () => {
  $("generateExecutiveBtn").disabled = !rows.length || !$("aiConsent").checked;
  $("aiStatus").textContent = $("aiConsent").checked
    ? "Autorización confirmada. Puedes solicitar el informe."
    : "Marca la autorización para enviar el resumen estadístico agregado.";
});

function isSensitiveFieldName(field) {
  return /(^|\b)(nombre|persona|correo|email|telefono|celular|domicilio|direccion|dirección|curp|rfc|matricula|matrícula|expediente|identificador|id|folio|cuenta|usuario|password|contraseña|fecha de nacimiento)(\b|$)/i.test(String(field));
}

function buildAiAnalysisPayload() {
  const missing = rows.reduce((sum, row) => sum + headers.filter(h => row[h] === "" || row[h] === null).length, 0);
  const numericSummary = numericHeaders().filter(field => !isSensitiveFieldName(field)).map(field => {
    const values = rows.filter(r => isNumeric(r[field])).map(r => numericValue(r[field]));
    const total = values.reduce((a,b) => a+b, 0);
    return {
      variable: field,
      registrosValidos: values.length,
      suma: Number(total.toFixed(4)),
      promedio: values.length ? Number((total / values.length).toFixed(4)) : null,
      minimo: values.length ? Math.min(...values) : null,
      maximo: values.length ? Math.max(...values) : null
    };
  });
  const categorySummary = categoryHeaders().filter(field => !isSensitiveFieldName(field)).slice(0, 8).map(field => {
    const counts = new Map();
    rows.forEach(row => {
      const label = String(row[field] ?? "Sin dato").trim() || "Sin dato";
      counts.set(label, (counts.get(label) || 0) + 1);
    });
    return { variable: field, categoriasDistintas: counts.size, categoriasFrecuentes: [...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([categoria, frecuencia])=>({categoria, frecuencia})) };
  });
  let selectedChart = null;
  if ($("valueSelect").value && !isSensitiveFieldName($("categorySelect").value) && !isSensitiveFieldName($("valueSelect").value)) {
    const category = $("categorySelect").value;
    const field = $("valueSelect").value;
    const type = $("chartType").value;
    const grouped = type === "line" ? getGroupedDataInSourceOrder(category, field) : getGroupedData(category, field);
    const plotted = grouped.slice(0,12);
    const sum = plotted.reduce((a,item)=>a+item[1],0);
    selectedChart = {
      tipo: type === "bar" ? "barras" : type === "line" ? "líneas" : "circular",
      variable: field, agrupacion: category,
      totalCategoriasDisponibles: grouped.length, categoriasRepresentadas: plotted.length,
      valores: plotted.map(([categoria,valor])=>({categoria,valor:Number(valor.toFixed(4)),participacionPorcentual:sum ? Number((valor/sum*100).toFixed(2)) : null}))
    };
  }
  return {
    nombreArchivo: "Archivo cargado en CUPA Analytics",
    nota: "Se envían únicamente resúmenes agregados. No incluir filas individuales, nombres de personas, domicilios, teléfonos ni identificadores.",
    estructura: { registros: rows.length, columnas: headers, cantidadColumnas: headers.length },
    calidad: { celdasVacias: missing, celdasTotales: rows.length * headers.length, completitudPorcentual: Number((((rows.length*headers.length-missing)/(rows.length*headers.length))*100).toFixed(2)) },
    resumenVariablesNumericas: numericSummary,
    resumenVariablesCategoricas: categorySummary,
    graficaSeleccionada: selectedChart
  };
}

function renderMarkdownLite(markdown) {
  const escaped = escapeHtml(markdown);
  return escaped
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^# (.*)$/gm, "<h1>$1</h1>")
    .replace(/^> (.*)$/gm, "<blockquote>$1</blockquote>")
    .replace(/^[-*] (.*)$/gm, "<li>$1</li>")
    .replace(/(<li>.*<\/li>\n?)+/g, block => `<ul>${block}</ul>`)
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .split(/\n{2,}/).map(part => {
      const trimmed = part.trim();
      if (!trimmed || /^<(h[1-3]|ul|blockquote)/.test(trimmed)) return trimmed;
      return `<p>${trimmed.replace(/\n/g,"<br>")}</p>`;
    }).join("\n");
}

$("generateExecutiveBtn").addEventListener("click", async () => {
  if (!rows.length) return;
  if (!$("aiConsent").checked) { $("aiStatus").textContent = "Confirma la autorización antes de enviar el resumen."; return; }
  const button = $("generateExecutiveBtn");
  button.disabled = true;
  $("aiStatus").textContent = "La IA está elaborando el informe. Esto puede tardar unos segundos…";
  $("executiveReport").innerHTML = '<div class="ai-loading">Analizando indicadores y la gráfica seleccionada…</div>';
  try {
    const payload = buildAiAnalysisPayload();
    const response = await fetch("/api/executive-report", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
    });
    
const responseText = await response.text();

let result;

try {
  result = JSON.parse(responseText);
} catch {
  throw new Error(
    `El servidor devolvió una respuesta no válida. Código HTTP: ${response.status}. Respuesta: ${responseText.slice(0, 300) || "Vacía"}`
  );
}

if (!response.ok) {
  throw new Error(result.error || `Error del servidor: ${response.status}`);
}
    if (!response.ok) throw new Error(result.error || "No fue posible generar el informe.");
    latestExecutiveReport = result.report;
    latestExecutiveChartImage = chart ? chart.toBase64Image("image/png", 1) : null;
    $("executiveReport").innerHTML = renderMarkdownLite(latestExecutiveReport);
    $("executivePdfBtn").disabled = false;
    $("executiveCopyBtn").disabled = false;
    $("aiStatus").textContent = `Informe generado con ${result.model || "IA"}. Revisa el contenido antes de utilizarlo.`;
  } catch (error) {
    $("executiveReport").innerHTML = `<p><strong>No se pudo generar el informe.</strong> ${escapeHtml(error.message)}</p><p>Comprueba que el servidor esté iniciado, que la clave API esté configurada y que haya conexión a internet.</p>`;
    $("aiStatus").textContent = "Error al conectar con la IA.";
  } finally {
    button.disabled = !$("aiConsent").checked;
  }
});

$("executiveCopyBtn").addEventListener("click", async () => {
  if (!latestExecutiveReport) return;
  await navigator.clipboard.writeText(latestExecutiveReport);
  $("executiveCopyBtn").textContent = "Informe copiado";
  setTimeout(() => $("executiveCopyBtn").textContent = "Copiar informe ejecutivo", 1600);
});

$("executivePdfBtn").addEventListener("click", () => {
  if (!latestExecutiveReport) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 17;
  let y = 18;
  const addWrapped = (text, fontSize=10, lineHeight=5) => {
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(text, pageWidth - margin*2);
    for (const line of lines) {
      if (y > pageHeight - 18) { doc.addPage(); y = 18; }
      doc.text(line, margin, y); y += lineHeight;
    }
  };
  doc.setFont("helvetica", "bold"); doc.setFontSize(19); doc.setTextColor(32,155,99); doc.text("CULIACÁN PARTICIPA", margin, y); y += 8;
  doc.setFontSize(15); doc.setTextColor(40,55,48); doc.text("INFORME EJECUTIVO", margin, y); y += 7;
  doc.setFont("helvetica", "normal"); doc.setTextColor(90,100,95); addWrapped(`CUPA Analytics · Archivo: ${currentFileName} · Generado: ${new Date().toLocaleString("es-MX")}`, 8, 4); y += 4;
  doc.setDrawColor(32,155,99); doc.line(margin,y,pageWidth-margin,y); y += 8;
  const plain = latestExecutiveReport.replace(/^#{1,3} /gm, "").replace(/\*\*/g, "").replace(/^[-*] /gm, "• ");
  plain.split(/\n{2,}/).forEach(paragraph => {
    const text = paragraph.trim(); if (!text) return;
    const heading = text.length < 100 && !/[.!?]$/.test(text);
    if (heading) { y += 2; doc.setFont("helvetica", "bold"); doc.setTextColor(40,75,55); addWrapped(text, 11, 5.5); doc.setFont("helvetica", "normal"); doc.setTextColor(45,50,48); }
    else addWrapped(text.replace(/^[-*] /gm,"• "), 9.5, 4.8);
    y += 2;
  });
  if (latestExecutiveChartImage) {
    if (y > pageHeight - 90) { doc.addPage(); y = 18; }
    y += 4; doc.setFont("helvetica","bold"); doc.setFontSize(11); doc.text("Gráfica analizada en CUPA",margin,y); y += 5;
    const imageWidth = pageWidth - margin*2;
    doc.addImage(latestExecutiveChartImage,"PNG",margin,y,imageWidth,65,"chart","FAST");
  }
  const pages = doc.getNumberOfPages();
  for (let page=1; page<=pages; page++) { doc.setPage(page); doc.setFontSize(8); doc.setTextColor(130); doc.text(`CUPA Analytics · Página ${page} de ${pages}`,pageWidth-margin,pageHeight-9,{align:"right"}); }
  doc.save("CUPA_Informe_Ejecutivo.pdf");
});
