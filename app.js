/* Lucky Label Maker SWC */
const $ = (sel) => document.querySelector(sel);
const DPI_DEFAULT = 300;

const A4 = { w: 210, h: 297 }; // millimetre
const GRID = { rows: 4, cols: 3 };
const MARGIN_MM = 10;
const GUTTER_X = 5;
const GUTTER_Y = 7;
const MIN_INNER_SIZE_FACTOR = 0.018; // 1.8%

const state = {
  gradientSeed: Math.random(),
  gradientStops: null,
};

function mmToPx(mm, dpi) {
  return Math.round((mm * dpi) / 25.4);
}
function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}
function deg2rad(d) {
  return (d * Math.PI) / 180;
}

function hexToRgb(hex) {
  const n = hex.replace("#", "");
  const bigint = parseInt(n, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return { r, g, b };
}
function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}
function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  let h,
    s,
    l = (max + min) / 2;
  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}
function hslToRgb(h, s, l) {
  h /= 360;
  s /= 100;
  l /= 100;
  let r, g, b;
  if (s === 0) {
    r = g = b = l;
  } else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
  };
}
function lighten(hex, amt) {
  const { r, g, b } = hexToRgb(hex);
  const { h, s, l } = rgbToHsl(r, g, b);
  const nl = clamp(l + amt, 0, 100);
  const { r: rr, g: gg, b: bb } = hslToRgb(h, s, nl);
  return rgbToHex(rr, gg, bb);
}
function getContrastColor(hex) {
  const { r, g, b } = hexToRgb(hex);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 140 ? "#111111" : "#ffffff";
}

function randomGradientFromBase(baseHex, canvas) {
  // random angle vector for linear gradient across canvas
  const angle = Math.random() * Math.PI * 2;
  const cx = canvas.width / 2,
    cy = canvas.height / 2;
  const r = Math.max(canvas.width, canvas.height);
  const x0 = cx + Math.cos(angle) * -r;
  const y0 = cy + Math.sin(angle) * -r;
  const x1 = cx + Math.cos(angle) * r;
  const y1 = cy + Math.sin(angle) * r;

  const ctx = canvas.getContext("2d");
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  const a = lighten(baseHex, 18);
  const b = lighten(baseHex, -6);
  const c = lighten(baseHex, -18);
  grad.addColorStop(0, a);
  grad.addColorStop(0.55, baseHex);
  grad.addColorStop(1, c);
  // update legend swatches
  $("#swatchA").style.background = a;
  $("#swatchB").style.background = baseHex;
  $("#swatchC").style.background = c;
  state.gradientStops = [a, baseHex, c];
  return grad;
}

function drawCircularText(ctx, text, cx, cy, radius, options) {
  const {
    fontFamily = "Outfit",
    baseSizePx = 22,
    maxArcDeg = 340,
    spaceExtraDeg = 6,
  } = options || {};

  const txt = " " + text + " ";
  let size = baseSizePx;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${size}px ${fontFamily}`;

  const metrics = [...txt].map((ch) => ctx.measureText(ch).width);
  const totalW = metrics.reduce((a, b) => a + b, 0);

  const maxArc = (maxArcDeg * Math.PI) / 180;
  const scale = maxArc / totalW;

  let startAngle = Math.PI - (totalW * scale) / 2;

  const spaceExtraRad = deg2rad(spaceExtraDeg);
  ctx.save();
  let angle = startAngle;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    const w = metrics[i];
    const delta = w * scale;
    angle += delta / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(ch, 0, -2);
    ctx.restore();
    angle += delta / 2;
    if (ch === " ") {
      angle += spaceExtraRad; // extra gap at spaces
    }
  }
  ctx.restore();
  ctx.restore();
}

function drawLabelCanvas(cfg) {
  const {
    number,
    title,
    date,
    venue,
    diameterMM = 60,
    dpi = DPI_DEFAULT,
    theme = "#7c3aed",
  } = cfg;
  const px = mmToPx(diameterMM, dpi);
  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext("2d");

  // background clear
  ctx.clearRect(0, 0, px, px);

  // gradient fill circle
  const grad = randomGradientFromBase(theme, canvas);
  ctx.save();
  ctx.beginPath();
  ctx.arc(px / 2, px / 2, px * 0.48, 0, Math.PI * 2);
  ctx.closePath();

  // shadow glow
  ctx.shadowColor = theme + "66";
  ctx.shadowBlur = Math.max(18, px * 0.03);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.restore();

  // ring stroke
  ctx.beginPath();
  ctx.arc(px / 2, px / 2, px * 0.48, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = Math.max(2, px * 0.005);
  ctx.stroke();

  // event name around circle
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "transparent";
  const titleBase = Math.round(px * 0.06) * (cfg.titlePct || 1);
  drawCircularText(ctx, title, px / 2, px / 2, px * 0.39, {
    baseSizePx: titleBase,
    maxArcDeg: 340,
    spaceExtraDeg: cfg.spaceDeg || 6,
  });

  // inner content
  const innerPad = px * 0.18; // more space between arc and details
  const contentW = px - innerPad * 2;
  const cx = px / 2,
    cy = px / 2;

  const contrast = getContrastColor(
    state.gradientStops ? state.gradientStops[1] : theme
  );
  ctx.fillStyle = contrast;

  // main number
  let numSize = Math.round(px * 0.32 * (cfg.numberPct || 1));
  ctx.font = `900 ${numSize}px Outfit`;
  // ensure number fits width
  while (ctx.measureText(String(number)).width > contentW * 0.9) {
    numSize -= 2;
    ctx.font = `900 ${numSize}px Outfit`;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(number), cx, cy - px * 0.03);

  // adjustable vertical gaps
  const baseDateGap = numSize * 0.55;
  const baseLineGap = px * 0.03;

  const dateGap = baseDateGap * (cfg.dateGapPct || 1);
  const lineGap = baseLineGap * (cfg.numGapPct || 1);

  let minorSize = Math.round(px * 0.06 * (cfg.innerTextPct || 1));
  ctx.font = `600 ${minorSize}px Outfit`;

  let d = date;
  let v = venue;

  // shrink if needed
  const minInnerPx = Math.max(8, Math.round(px * MIN_INNER_SIZE_FACTOR));
  while (
    ctx.measureText(d).width > contentW * 0.95 ||
    ctx.measureText(v).width > contentW * 0.95
  ) {
    minorSize -= 1.5;
    if (minorSize < minInnerPx) break;
    ctx.font = `600 ${minorSize}px Outfit`;
  }

  // independent control of date & venue spacing
  ctx.fillText(d, cx, cy + dateGap);
  ctx.fillText(v, cx, cy + dateGap + minorSize + lineGap);

  return canvas;
}

function computeGrid(labelD) {
  const usableW = A4.w - 2 * MARGIN_MM;
  const usableH = A4.h - 2 * MARGIN_MM;
  let d = labelD;
  if (d === "auto") {
    const dX = (usableW - GUTTER_X * (GRID.cols - 1)) / GRID.cols;
    const dY = (usableH - GUTTER_Y * (GRID.rows - 1)) / GRID.rows;
    d = Math.floor(Math.min(dX, dY));
  }
  const totalW = d * GRID.cols + GUTTER_X * (GRID.cols - 1);
  const totalH = d * GRID.rows + GUTTER_Y * (GRID.rows - 1);
  const offsetX = MARGIN_MM + (usableW - totalW) / 2;
  const offsetY = MARGIN_MM + (usableH - totalH) / 2;
  return { d, offsetX, offsetY };
}

function generatePDF() {
  if (!$("#totalLabels").reportValidity() || !$("#startNumber").reportValidity()) return;
  const title = ($("#eventName").value || "").trim();
  const date = ($("#eventDate").value || "").trim();
  const venue = ($("#eventVenue").value || "").trim();
  const total = parseInt($("#totalLabels").value || "1", 10);
  const start = parseInt($("#startNumber").value || "1", 10);
  const base = $("#themeColor").value;
  const dpi = parseInt($("#dpi").value, 10);
  const sizeSel = $("#labelSize").value;
  const labelD = sizeSel === "auto" ? "auto" : parseInt(sizeSel, 10);
  const titlePct = parseInt($("#titleSizePct").value || "100", 10) / 100;
  const spaceDeg = parseFloat($("#titleGapDeg").value || "6");
  const innerTextPct = parseInt($("#innerTextPct").value || "100", 10) / 100;
  const numberPct = parseInt($("#numberSizePct").value || "100", 10) / 100;
  const numGapPct = parseInt($("#numGapPct")?.value || "100", 10) / 100;
  const dateGapPct = parseInt($("#dateGapPct")?.value || "100", 10) / 100;

  if (!title) {
    alert("Please enter an event name");
    return;
  }
  if (total < 1) {
    alert("Total labels must be at least 1");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });

  const grid = computeGrid(labelD);

  let countOnPage = 0;
  const perPage = GRID.rows * GRID.cols;

  for (let idx = 0; idx < total; idx++) {
    if (idx > 0 && idx % perPage === 0) {
      doc.addPage("a4", "portrait");
      countOnPage = 0;
      // after page change draw grid again
    }
    const pageIndex = idx % perPage;
    const row = Math.floor(pageIndex / GRID.cols);
    const col = pageIndex % GRID.cols;
    const x = grid.offsetX + col * (grid.d + GUTTER_X);
    const y = grid.offsetY + row * (grid.d + GUTTER_Y);

    // draw cut grid light guides
    doc.setDrawColor(210);
    doc.setLineWidth(0.1);
    doc.circle(x + grid.d / 2, y + grid.d / 2, grid.d / 2, "S");

    // create canvas for this label
    const number = start + idx;
    const canvas = drawLabelCanvas({
      number,
      title,
      date,
      venue,
      diameterMM: grid.d,
      dpi,
      theme: base,
      titlePct,
      spaceDeg,
      innerTextPct,
      numberPct,
      numGapPct,
      dateGapPct,
    });
    const dataUrl = canvas.toDataURL("image/png");
    doc.addImage(dataUrl, "PNG", x, y, grid.d, grid.d);
    countOnPage++;
  }

  // draw full cut lines for the page as simple crosshair grid
  function drawPageGrid() {
    const grid = computeGrid(labelD);
    for (let r = 0; r < GRID.rows - 1; r++) {
      const y = grid.offsetY + (r + 1) * grid.d + r * GUTTER_Y + GUTTER_Y / 2;
      doc.setDrawColor(220);
      doc.setLineWidth(0.1);
      doc.line(MARGIN_MM, y, A4.w - MARGIN_MM, y);
    }
    for (let c = 0; c < GRID.cols - 1; c++) {
      const x = grid.offsetX + (c + 1) * grid.d + c * GUTTER_X + GUTTER_X / 2;
      doc.setDrawColor(220);
      doc.setLineWidth(0.1);
      doc.line(x, MARGIN_MM, x, A4.h - MARGIN_MM);
    }
  }
  drawPageGrid();

  doc.save("lucky-labels.pdf");
}

function updatePreview() {
  const canvas = $("#previewCanvas");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const title = ($("#eventName").value || "").trim() || "Sample Event";
  const date = ($("#eventDate").value || "").trim() || "18 October 2025";
  const venue = ($("#eventVenue").value || "").trim() || "Ficus Green";
  const base = $("#themeColor").value;
  const dpi = 300;

  // read sliders
  const titlePct = parseInt($("#titleSizePct").value || "100", 10) / 100;
  const spaceDeg = parseFloat($("#titleGapDeg").value || "6");
  const innerTextPct = parseInt($("#innerTextPct").value || "100", 10) / 100;
  const numberPct = parseInt($("#numberSizePct").value || "100", 10) / 100;
  const numGapPct = parseInt($("#numGapPct").value || "100", 10) / 100;
  const dateGapPct = parseInt($("#dateGapPct").value || "100", 10) / 100;

  // update labels
  $("#titleSizePctVal").textContent = Math.round(titlePct * 100);
  $("#titleGapDegVal").textContent = spaceDeg;
  $("#innerTextPctVal").textContent = Math.round(innerTextPct * 100);
  $("#numberSizePctVal").textContent = Math.round(numberPct * 100);
  $("#numGapPctVal").textContent = Math.round(numGapPct * 100);
  $("#dateGapPctVal").textContent = Math.round(dateGapPct * 100);

  // scale preview to fit
  const temp = drawLabelCanvas({
    number: 88,
    title,
    date,
    venue,
    diameterMM: 60,
    dpi,
    theme: base,
    titlePct,
    spaceDeg,
    innerTextPct,
    numberPct,
    numGapPct,
    dateGapPct,
  });

  const size = Math.min(canvas.width, canvas.height) * 0.9;
  ctx.drawImage(
    temp,
    (canvas.width - size) / 2,
    (canvas.height - size) / 2,
    size,
    size
  );
}

function bind() {
  $("#previewOne").addEventListener("click", updatePreview);
  $("#randomise").addEventListener("click", () => {
    state.gradientSeed = Math.random();
    updatePreview();
  });
  $("#makePdf").addEventListener("click", generatePDF);
  [
    "eventName",
    "eventDate",
    "eventVenue",
    "themeColor",
    "titleSizePct",
    "titleGapDeg",
    "innerTextPct",
    "numberSizePct",
    "numGapPct",
    "dateGapPct",
  ].forEach((id) => {
    $("#" + id).addEventListener("input", updatePreview);
  });
  updatePreview();
}

document.addEventListener("DOMContentLoaded", bind);

;(() => {
  const total = document.getElementById('totalLabels');
  const start = document.getElementById('startNumber');
  const range = document.createElement('output');
  total.required = start.required = true;
  start.after(range);
  const update = () => {
    range.textContent = total.validity.valid && start.validity.valid
      ? 'Serials ' + start.value + ' – ' + (+start.value + +total.value - 1)
      : 'Enter whole numbers from 1 to 9999';
  };
  [start, total].forEach(input => input.addEventListener('input', update));
  update();
})();
