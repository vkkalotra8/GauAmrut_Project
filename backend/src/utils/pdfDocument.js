const PDFDocument = require('pdfkit');

const COLORS = { navy: '#17324D', teal: '#16827A', pale: '#EAF5F3', ink: '#1F2937', muted: '#64748B', line: '#D8E2EA', white: '#FFFFFF' };
const PAGE = { width: 595.28, height: 841.89, margin: 42 };
const clean = (value, fallback = 'N/A') => String(value ?? '').trim() || fallback;
const safeFilePart = (value, fallback = 'Customer') => clean(value, fallback).replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 70) || fallback;

const isoDate = (value = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(value));
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};

const buildPdfFileName = (customerName, documentLabel, date = new Date()) =>
  `${safeFilePart(customerName, 'All_Customers')}_${isoDate(date)}_${safeFilePart(documentLabel, 'Report')}.pdf`;

const createPdf = () => new PDFDocument({
  size: 'A4', margins: { top: PAGE.margin, right: PAGE.margin, bottom: 54, left: PAGE.margin }, bufferPages: true,
  info: { Title: 'GauAmrut Report', Author: 'GauAmrut' }
});

const drawWatermark = (doc) => {
  const cx = PAGE.width / 2;
  const cy = PAGE.height / 2;
  doc.save().fillColor(COLORS.teal).opacity(0.055).font('Helvetica-Bold').fontSize(54);
  [-32, 32].forEach((angle) => {
    doc.save().rotate(angle, { origin: [cx, cy] });
    doc.text('GauAmrut', cx - 175, cy - 33, { width: 350, align: 'center', lineBreak: false });
    doc.restore();
  });
  doc.restore().opacity(1);
};

const finalizePdf = (doc) => {
  const range = doc.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index += 1) {
    doc.switchToPage(index);
    const originalBottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    drawWatermark(doc);
    doc.save().strokeColor(COLORS.line).lineWidth(0.6).moveTo(PAGE.margin, PAGE.height - 38).lineTo(PAGE.width - PAGE.margin, PAGE.height - 38).stroke();
    doc.fillColor(COLORS.muted).font('Helvetica').fontSize(8);
    doc.text('Generated securely by GauAmrut', PAGE.margin, PAGE.height - 29, { width: 220, lineBreak: false });
    doc.text(`Page ${index + 1} of ${range.count}`, 400, PAGE.height - 29, { width: 153, align: 'right', lineBreak: false });
    doc.restore();
    doc.page.margins.bottom = originalBottomMargin;
  }
  doc.end();
};

const addSectionTitle = (doc, title) => {
  if (doc.y > PAGE.height - 95) doc.addPage();
  const y = doc.y + 4;
  doc.rect(PAGE.margin, y, 4, 18).fill(COLORS.teal);
  doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(11).text(title, PAGE.margin + 12, y + 3, { lineBreak: false });
  doc.y = y + 28;
};

const addDetailsGrid = (doc, entries) => {
  const items = entries.filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '');
  const colWidth = (PAGE.width - (PAGE.margin * 2)) / 2;
  for (let index = 0; index < items.length; index += 2) {
    if (doc.y > PAGE.height - 78) doc.addPage();
    const rowY = doc.y;
    items.slice(index, index + 2).forEach(([label, value], itemIndex) => {
      const x = PAGE.margin + (itemIndex * colWidth);
      doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(7.5).text(String(label).toUpperCase(), x, rowY, { width: colWidth - 16 });
      doc.fillColor(COLORS.ink).font('Helvetica').fontSize(9.5).text(clean(value), x, rowY + 11, { width: colWidth - 16, ellipsis: true });
    });
    doc.y = rowY + 31;
  }
  doc.moveDown(0.25);
};

const addDocumentHeader = (doc, { title, period, milkman = {}, customer = null }) => {
  const top = doc.y;
  doc.roundedRect(PAGE.margin, top, PAGE.width - (PAGE.margin * 2), 74, 5).fill(COLORS.navy);
  doc.fillColor(COLORS.white).font('Helvetica-Bold').fontSize(22).text(clean(milkman.business_name, 'Dairy'), PAGE.margin + 18, top + 14, { width: 330, ellipsis: true });
  doc.font('Helvetica').fontSize(9).fillColor('#D8EAF0').text(`GauAmrut Dairy Management | Code: ${clean(milkman.milkman_code)}`, PAGE.margin + 18, top + 44);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.white).text(clean(title, 'Report'), PAGE.width - 230, top + 18, { width: 170, align: 'right' });
  doc.font('Helvetica').fontSize(8).fillColor('#D8EAF0').text(clean(period, `Generated ${isoDate()}`), PAGE.width - 230, top + 40, { width: 170, align: 'right' });
  doc.y = top + 88;
  addSectionTitle(doc, 'Dairy Details');
  addDetailsGrid(doc, [['Milkman', milkman.full_name], ['Mobile', milkman.mobile_number], ['Email', milkman.email], ['UPI ID', milkman.upi_id]]);
  if (customer) {
    addSectionTitle(doc, 'Customer Details');
    addDetailsGrid(doc, [
      ['Name', customer.full_name || customer.name], ['Mobile', customer.mobile_number || customer.phone], ['Email', customer.email], ['Address', customer.address],
      ['Customer ID', customer.id], ['Join Date', customer.start_date || customer.joinDate], ['Cow Rate', customer.cow_rate], ['Buffalo Rate', customer.buffalo_rate],
      ['Preferred Language', customer.preferred_language], ['Status', customer.is_active === false ? 'Inactive' : 'Active']
    ]);
  }
};

const addSummaryCards = (doc, items) => {
  const filtered = items.filter(Boolean);
  const gap = 7;
  const cardWidth = (PAGE.width - (PAGE.margin * 2) - (gap * (filtered.length - 1))) / filtered.length;
  if (doc.y > PAGE.height - 100) doc.addPage();
  const y = doc.y;
  filtered.forEach(({ label, value }, index) => {
    const x = PAGE.margin + index * (cardWidth + gap);
    doc.roundedRect(x, y, cardWidth, 52, 4).fillAndStroke(COLORS.pale, '#CBE3DF');
    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(7).text(String(label).toUpperCase(), x + 8, y + 9, { width: cardWidth - 16, align: 'center' });
    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(13).text(clean(value, '0'), x + 8, y + 27, { width: cardWidth - 16, align: 'center', ellipsis: true });
  });
  doc.y = y + 64;
};

const addTable = (doc, { columns, rows, emptyMessage = 'No records available.' }) => {
  const tableWidth = PAGE.width - (PAGE.margin * 2);
  const headerHeight = 24;
  const drawHeader = () => {
    const y = doc.y;
    doc.rect(PAGE.margin, y, tableWidth, headerHeight).fill(COLORS.navy);
    let x = PAGE.margin;
    columns.forEach((column) => {
      doc.fillColor(COLORS.white).font('Helvetica-Bold').fontSize(7.2).text(column.label, x + 5, y + 8, { width: column.width - 10, align: column.align || 'left', lineBreak: false });
      x += column.width;
    });
    doc.y = y + headerHeight;
  };
  if (!rows.length) {
    const y = doc.y;
    doc.roundedRect(PAGE.margin, y, tableWidth, 38, 3).fillAndStroke('#F8FAFC', COLORS.line);
    doc.fillColor(COLORS.muted).font('Helvetica').fontSize(9).text(emptyMessage, PAGE.margin + 10, y + 13, { width: tableWidth - 20, align: 'center' });
    doc.y = y + 48;
    return;
  }
  drawHeader();
  rows.forEach((row, rowIndex) => {
    const values = columns.map((column) => clean(row[column.key], '-'));
    const heights = values.map((value, index) => doc.heightOfString(value, { width: columns[index].width - 10 }));
    const rowHeight = Math.max(24, Math.max(...heights) + 12);
    if (doc.y + rowHeight > PAGE.height - 58) { doc.addPage(); doc.y = PAGE.margin; drawHeader(); }
    const y = doc.y;
    if (rowIndex % 2 === 0) doc.rect(PAGE.margin, y, tableWidth, rowHeight).fill('#F8FAFC');
    doc.strokeColor(COLORS.line).lineWidth(0.4).moveTo(PAGE.margin, y + rowHeight).lineTo(PAGE.margin + tableWidth, y + rowHeight).stroke();
    let x = PAGE.margin;
    columns.forEach((column, index) => {
      doc.fillColor(COLORS.ink).font('Helvetica').fontSize(7.6).text(values[index], x + 5, y + 7, { width: column.width - 10, align: column.align || 'left' });
      x += column.width;
    });
    doc.y = y + rowHeight;
  });
  doc.moveDown(0.7);
};

module.exports = { addDetailsGrid, addDocumentHeader, addSectionTitle, addSummaryCards, addTable, buildPdfFileName, createPdf, finalizePdf, isoDate };
