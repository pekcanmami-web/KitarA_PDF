import * as pdfjsLib from "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.3.136/pdf.min.mjs";

const pdfInput = document.getElementById("pdfInput");
const imagesInput = document.getElementById("imagesInput");
const openPdfBtn = document.getElementById("openPdfBtn");
const scanDirBtn = document.getElementById("scanDirBtn");
const toggleDarkBtn = document.getElementById("toggleDarkBtn");
const toggleModeBtn = document.getElementById("toggleModeBtn");
const toggleOrientationBtn = document.getElementById("toggleOrientationBtn");
const bookmarkBtn = document.getElementById("bookmarkBtn");
const prevPageBtn = document.getElementById("prevPageBtn");
const nextPageBtn = document.getElementById("nextPageBtn");
const pageInput = document.getElementById("pageInput");
const totalPages = document.getElementById("totalPages");
const zoomInBtn = document.getElementById("zoomInBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const zoomLabel = document.getElementById("zoomLabel");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const searchResult = document.getElementById("searchResult");
const fileList = document.getElementById("fileList");
const docTitle = document.getElementById("docTitle");
const pdfViewer = document.getElementById("pdfViewer");
const viewerContainer = document.getElementById("viewerContainer");
const drawLayer = document.getElementById("drawLayer");

const highlightBtn = document.getElementById("highlightBtn");
const underlineBtn = document.getElementById("underlineBtn");
const strikeBtn = document.getElementById("strikeBtn");
const noteBtn = document.getElementById("noteBtn");
const drawBtn = document.getElementById("drawBtn");
const clearAnnoBtn = document.getElementById("clearAnnoBtn");
const fillFormHintBtn = document.getElementById("fillFormHintBtn");
const exportImagesBtn = document.getElementById("exportImagesBtn");
const exportTextBtn = document.getElementById("exportTextBtn");
const imagesToPdfBtn = document.getElementById("imagesToPdfBtn");
const protectPdfBtn = document.getElementById("protectPdfBtn");
const cloudHintBtn = document.getElementById("cloudHintBtn");

let pdfDoc = null;
let pdfBytes = null;
let currentPage = 1;
let scale = 1.0;
let continuousMode = true;
let verticalMode = true;
let loadedName = "";
let searchMatches = [];
let searchIndex = 0;
let tool = null;

const annotationStore = {};
const bookmarks = JSON.parse(localStorage.getItem("kitara_bookmarks") || "{}");
const drawingStore = {};

pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.3.136/pdf.worker.min.mjs";

openPdfBtn.addEventListener("click", () => pdfInput.click());
pdfInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  await openPdfFile(file);
});

scanDirBtn.addEventListener("click", async () => {
  if (!window.showDirectoryPicker) {
    alert("Bu tarayıcı dizin taramayı desteklemiyor.");
    return;
  }
  try {
    const dirHandle = await window.showDirectoryPicker();
    await listPdfFilesFromDirectory(dirHandle);
  } catch (err) {
    if (err?.name !== "AbortError") console.error(err);
  }
});

toggleDarkBtn.addEventListener("click", () => {
  document.body.classList.toggle("dark");
});

toggleModeBtn.addEventListener("click", () => {
  continuousMode = !continuousMode;
  toggleModeBtn.textContent = continuousMode ? "Sürekli Mod" : "Sayfa Modu";
  if (pdfDoc) renderPdf();
});

toggleOrientationBtn.addEventListener("click", () => {
  verticalMode = !verticalMode;
  toggleOrientationBtn.textContent = verticalMode ? "Dikey" : "Yatay";
  pdfViewer.style.flexDirection = verticalMode ? "column" : "row";
});

bookmarkBtn.addEventListener("click", () => {
  if (!pdfDoc || !loadedName) return;
  if (!bookmarks[loadedName]) bookmarks[loadedName] = [];
  if (!bookmarks[loadedName].includes(currentPage)) bookmarks[loadedName].push(currentPage);
  bookmarks[loadedName].sort((a, b) => a - b);
  localStorage.setItem("kitara_bookmarks", JSON.stringify(bookmarks));
  alert(`Sayfa ${currentPage} yer imlerine eklendi.`);
});

prevPageBtn.addEventListener("click", () => goToPage(currentPage - 1));
nextPageBtn.addEventListener("click", () => goToPage(currentPage + 1));
pageInput.addEventListener("change", () => goToPage(Number(pageInput.value)));

zoomInBtn.addEventListener("click", () => setZoom(scale + 0.15));
zoomOutBtn.addEventListener("click", () => setZoom(scale - 0.15));

searchBtn.addEventListener("click", runSearch);
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") runSearch();
});

highlightBtn.addEventListener("click", () => setTool("highlight", highlightBtn));
underlineBtn.addEventListener("click", () => setTool("underline", underlineBtn));
strikeBtn.addEventListener("click", () => setTool("strike", strikeBtn));
noteBtn.addEventListener("click", () => setTool("note", noteBtn));
drawBtn.addEventListener("click", () => setTool("draw", drawBtn));

clearAnnoBtn.addEventListener("click", () => {
  if (!loadedName) return;
  annotationStore[loadedName] = {};
  drawingStore[loadedName] = {};
  renderPdf();
});

fillFormHintBtn.addEventListener("click", () => {
  alert(
    "PDF.js form alanlarını görüntüler ve çoğu alanda düzenlemeye izin verir. " +
      "Kalıcı kayıt için 'Parola Koru (Yeni PDF)' veya dışa aktarma adımlarını kullan."
  );
});

exportImagesBtn.addEventListener("click", exportPdfToImages);
exportTextBtn.addEventListener("click", exportPdfText);
imagesToPdfBtn.addEventListener("click", () => imagesInput.click());
imagesInput.addEventListener("change", imagesToPdf);
protectPdfBtn.addEventListener("click", createProtectedPdfCopy);
cloudHintBtn.addEventListener("click", () => {
  alert(
    "Bulut entegrasyonu için bu web uygulamasını bir backend API ile birleştirebilir " +
      "ve Google Drive/OneDrive/Dropbox OAuth akışları ekleyebilirsin."
  );
});

viewerContainer.addEventListener("scroll", () => {
  if (!continuousMode) return;
  const pages = [...pdfViewer.querySelectorAll(".page-wrap")];
  if (!pages.length) return;
  const offset = viewerContainer.scrollTop + 90;
  let active = 1;
  for (const pageEl of pages) {
    if (pageEl.offsetTop <= offset) active = Number(pageEl.dataset.page);
  }
  currentPage = active;
  pageInput.value = String(active);
});

window.addEventListener("resize", () => {
  resizeDrawLayer();
});

function setTool(nextTool, btn) {
  if (tool === nextTool) {
    tool = null;
    btn.classList.remove("active");
    drawLayer.style.pointerEvents = "none";
    return;
  }
  [highlightBtn, underlineBtn, strikeBtn, noteBtn, drawBtn].forEach((b) => b.classList.remove("active"));
  tool = nextTool;
  btn.classList.add("active");
  drawLayer.style.pointerEvents = nextTool === "draw" ? "auto" : "none";
}

async function openPdfFile(file) {
  loadedName = file.name;
  docTitle.textContent = file.name;
  pdfBytes = await file.arrayBuffer();
  pdfDoc = await pdfjsLib.getDocument({ data: pdfBytes }).promise;
  currentPage = 1;
  totalPages.textContent = `/ ${pdfDoc.numPages}`;
  pageInput.value = "1";
  annotationStore[loadedName] ||= {};
  drawingStore[loadedName] ||= {};
  await renderPdf();
}

async function renderPdf() {
  if (!pdfDoc) return;
  pdfViewer.innerHTML = "";
  const start = continuousMode ? 1 : currentPage;
  const end = continuousMode ? pdfDoc.numPages : currentPage;

  for (let pageNum = start; pageNum <= end; pageNum += 1) {
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale });

    const wrap = document.createElement("div");
    wrap.className = "page-wrap";
    wrap.dataset.page = String(pageNum);
    wrap.style.width = `${viewport.width}px`;
    wrap.style.height = `${viewport.height}px`;

    const canvas = document.createElement("canvas");
    canvas.className = "pdf-page";
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    wrap.appendChild(canvas);

    const textLayer = document.createElement("div");
    textLayer.className = "textLayer";
    wrap.appendChild(textLayer);

    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport }).promise;

    const textContent = await page.getTextContent();
    pdfjsLib.renderTextLayer({
      textContentSource: textContent,
      container: textLayer,
      viewport
    });

    bindAnnotationEvents(wrap, pageNum);
    renderSavedAnnotations(wrap, pageNum);
    pdfViewer.appendChild(wrap);
  }

  if (!continuousMode) viewerContainer.scrollTop = 0;
  if (continuousMode) goToPage(currentPage, false);
  resizeDrawLayer();
  restoreDrawing();
}

function bindAnnotationEvents(wrap, pageNum) {
  wrap.addEventListener("click", (e) => {
    if (tool !== "note") return;
    const text = prompt("Not içeriğini gir:");
    if (!text) return;
    const rect = wrap.getBoundingClientRect();
    const left = e.clientX - rect.left;
    const top = e.clientY - rect.top;
    saveAnnotation(pageNum, { type: "note", left, top, text });
    addSticky(wrap, { left, top, text });
  });

  wrap.addEventListener("mouseup", () => {
    if (!["highlight", "underline", "strike"].includes(tool)) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    const pRect = wrap.getBoundingClientRect();
    const left = rect.left - pRect.left;
    const top = rect.top - pRect.top;
    const width = rect.width;
    const height = Math.max(rect.height, 18);
    if (width <= 2 || height <= 2) return;
    saveAnnotation(pageNum, { type: tool, left, top, width, height });
    addMark(wrap, { type: tool, left, top, width, height });
    selection.removeAllRanges();
  });
}

function saveAnnotation(pageNum, data) {
  annotationStore[loadedName] ||= {};
  annotationStore[loadedName][pageNum] ||= [];
  annotationStore[loadedName][pageNum].push(data);
  localStorage.setItem("kitara_annos", JSON.stringify(annotationStore));
}

function renderSavedAnnotations(wrap, pageNum) {
  try {
    Object.assign(annotationStore, JSON.parse(localStorage.getItem("kitara_annos") || "{}"));
  } catch {
    // ignore malformed local data
  }
  const list = annotationStore[loadedName]?.[pageNum] || [];
  for (const item of list) {
    if (item.type === "note") addSticky(wrap, item);
    else addMark(wrap, item);
  }
}

function addMark(wrap, item) {
  const el = document.createElement("div");
  el.className = `annotation ${item.type}`;
  el.style.left = `${item.left}px`;
  el.style.top = `${item.top}px`;
  el.style.width = `${item.width}px`;
  el.style.height = `${item.height}px`;
  wrap.appendChild(el);
}

function addSticky(wrap, item) {
  const note = document.createElement("div");
  note.className = "sticky-note";
  note.style.left = `${item.left}px`;
  note.style.top = `${item.top}px`;
  note.textContent = item.text;
  wrap.appendChild(note);

  let drag = false;
  let dx = 0;
  let dy = 0;
  note.addEventListener("mousedown", (e) => {
    drag = true;
    dx = e.offsetX;
    dy = e.offsetY;
  });
  window.addEventListener("mouseup", () => {
    drag = false;
  });
  wrap.addEventListener("mousemove", (e) => {
    if (!drag) return;
    const rect = wrap.getBoundingClientRect();
    note.style.left = `${e.clientX - rect.left - dx}px`;
    note.style.top = `${e.clientY - rect.top - dy}px`;
  });
}

function goToPage(page, renderSingle = true) {
  if (!pdfDoc) return;
  const bounded = Math.min(Math.max(page, 1), pdfDoc.numPages);
  currentPage = bounded;
  pageInput.value = String(bounded);
  if (!continuousMode && renderSingle) {
    renderPdf();
    return;
  }
  const target = pdfViewer.querySelector(`.page-wrap[data-page="${bounded}"]`);
  if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
}

function setZoom(nextScale) {
  scale = Math.min(Math.max(nextScale, 0.5), 3.2);
  zoomLabel.textContent = `%${Math.round(scale * 100)}`;
  renderPdf();
}

async function runSearch() {
  if (!pdfDoc) return;
  const keyword = searchInput.value.trim().toLowerCase();
  if (!keyword) return;
  searchMatches = [];
  searchIndex = 0;

  for (let i = 1; i <= pdfDoc.numPages; i += 1) {
    const page = await pdfDoc.getPage(i);
    const text = await page.getTextContent();
    const full = text.items.map((x) => x.str).join(" ").toLowerCase();
    if (full.includes(keyword)) searchMatches.push(i);
  }

  if (!searchMatches.length) {
    searchResult.textContent = "Sonuç bulunamadı.";
    return;
  }

  searchResult.textContent = `${searchMatches.length} sayfada sonuç bulundu.`;
  goToPage(searchMatches[searchIndex]);
  searchIndex = (searchIndex + 1) % searchMatches.length;
}

async function listPdfFilesFromDirectory(dirHandle) {
  fileList.innerHTML = "";
  for await (const entry of dirHandle.values()) {
    if (entry.kind !== "file" || !entry.name.toLowerCase().endsWith(".pdf")) continue;
    const row = document.createElement("div");
    row.className = "list-item";
    const nameSpan = document.createElement("span");
    nameSpan.textContent = entry.name;

    const openBtn = document.createElement("button");
    openBtn.className = "btn small";
    openBtn.textContent = "Aç";
    openBtn.addEventListener("click", async () => {
      const file = await entry.getFile();
      await openPdfFile(file);
    });

    const renameBtn = document.createElement("button");
    renameBtn.className = "btn small";
    renameBtn.textContent = "Yeniden Adlandır";
    renameBtn.addEventListener("click", async () => {
      const next = prompt("Yeni ad (uzantı dahil):", entry.name);
      if (!next || next === entry.name) return;
      alert(
        "Tarayıcı güvenliği nedeniyle doğrudan yeniden adlandırma her ortamda desteklenmez. " +
          "Bu adımı APK sürümünde native dosya API ile tamamlayabilirsin."
      );
    });

    row.append(nameSpan, openBtn, renameBtn);
    fileList.appendChild(row);
  }
}

async function exportPdfToImages() {
  if (!pdfDoc) return;
  for (let i = 1; i <= pdfDoc.numPages; i += 1) {
    const page = await pdfDoc.getPage(i);
    const viewport = page.getViewport({ scale: 1.6 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${loadedName || "document"}_sayfa_${i}.png`;
    link.click();
  }
}

async function exportPdfText() {
  if (!pdfDoc) return;
  let txt = "";
  for (let i = 1; i <= pdfDoc.numPages; i += 1) {
    const page = await pdfDoc.getPage(i);
    const text = await page.getTextContent();
    txt += `\n--- Sayfa ${i} ---\n`;
    txt += text.items.map((x) => x.str).join(" ");
    txt += "\n";
  }
  const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${loadedName || "belge"}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

async function imagesToPdf() {
  const files = [...(imagesInput.files || [])];
  if (!files.length) return;
  const { PDFDocument } = PDFLib;
  const out = await PDFDocument.create();

  for (const imgFile of files) {
    const bytes = await imgFile.arrayBuffer();
    let image;
    if (imgFile.type.includes("png")) image = await out.embedPng(bytes);
    else image = await out.embedJpg(bytes);
    const page = out.addPage([image.width, image.height]);
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  }

  const result = await out.save();
  downloadBytes(result, "images-to-pdf.pdf", "application/pdf");
  imagesInput.value = "";
}

async function createProtectedPdfCopy() {
  if (!pdfBytes) return;
  const password = prompt("Yeni PDF için parola gir:");
  if (!password) return;
  const { PDFDocument } = PDFLib;
  const src = await PDFDocument.load(pdfBytes);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, src.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  const bytes = await out.save();

  const encoded = new TextEncoder().encode(password);
  const encrypted = xorEncrypt(new Uint8Array(bytes), encoded);
  const blob = new Blob([encrypted], { type: "application/octet-stream" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${loadedName || "document"}.secure`;
  link.click();
  alert("Dosya .secure olarak kaydedildi. Uygulama içinde şifre çözme akışı eklenerek geri açılabilir.");
}

function xorEncrypt(bytes, keyBytes) {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    out[i] = bytes[i] ^ keyBytes[i % keyBytes.length];
  }
  return out;
}

function downloadBytes(bytes, filename, mime) {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function resizeDrawLayer() {
  drawLayer.width = viewerContainer.clientWidth;
  drawLayer.height = viewerContainer.clientHeight;
}

function restoreDrawing() {
  const imgData = drawingStore[loadedName]?.[currentPage];
  if (!imgData) {
    const ctx = drawLayer.getContext("2d");
    ctx.clearRect(0, 0, drawLayer.width, drawLayer.height);
    return;
  }
  const img = new Image();
  img.onload = () => {
    const ctx = drawLayer.getContext("2d");
    ctx.clearRect(0, 0, drawLayer.width, drawLayer.height);
    ctx.drawImage(img, 0, 0);
  };
  img.src = imgData;
}

let drawing = false;
let lastX = 0;
let lastY = 0;
drawLayer.addEventListener("mousedown", (e) => {
  if (tool !== "draw") return;
  drawing = true;
  lastX = e.offsetX;
  lastY = e.offsetY;
});
drawLayer.addEventListener("mousemove", (e) => {
  if (!drawing || tool !== "draw") return;
  const ctx = drawLayer.getContext("2d");
  ctx.strokeStyle = "#22c55e";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(lastX, lastY);
  ctx.lineTo(e.offsetX, e.offsetY);
  ctx.stroke();
  lastX = e.offsetX;
  lastY = e.offsetY;
});
window.addEventListener("mouseup", () => {
  if (!drawing) return;
  drawing = false;
  if (!loadedName) return;
  drawingStore[loadedName] ||= {};
  drawingStore[loadedName][currentPage] = drawLayer.toDataURL("image/png");
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
