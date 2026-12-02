import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatCurrency, formatShortDate } from './utils';
import type { Client, Invoice, InvoiceItem, Proposal, ProposalItem, UserProfile } from '@/types';

const NAVY: [number, number, number] = [23, 37, 84];
const PRIMARY: [number, number, number] = [37, 99, 235];
const SLATE_TEXT: [number, number, number] = [15, 23, 42];
const MUTED_TEXT: [number, number, number] = [100, 116, 139];
const BORDER_COLOR: [number, number, number] = [226, 232, 240];

function renderStudioHeader(
  doc: jsPDF,
  profile: UserProfile,
  documentType: 'PROPOSAL' | 'INVOICE',
  docNumber: string
) {
  // Top navy accent strip
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, 210, 8, 'F');

  let leftX = 18;

  if (profile.logoDataUrl && profile.logoDataUrl.startsWith('data:image/')) {
    try {
      const format = profile.logoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(profile.logoDataUrl, format, 18, 16, 16, 16);
      leftX = 38;
    } catch {
      leftX = 18;
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...NAVY);
  doc.text(profile.studioName || profile.fullName || 'FreelanceHub Studio', leftX, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED_TEXT);

  const contactLines = [
    profile.studioEmail || profile.email,
    profile.studioPhone,
    profile.studioAddress,
    profile.taxId ? `Tax ID: ${profile.taxId}` : '',
  ].filter(Boolean);

  let yPos = 27;
  contactLines.forEach((line) => {
    const wrapped = doc.splitTextToSize(String(line), 90);
    doc.text(wrapped, leftX, yPos);
    yPos += wrapped.length * 4;
  });

  // Right document label
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...PRIMARY);
  doc.text(documentType, 192, 23, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...SLATE_TEXT);
  doc.text(docNumber, 192, 30, { align: 'right' });

  doc.setDrawColor(...BORDER_COLOR);
  doc.setLineWidth(0.3);
  doc.line(18, Math.max(46, yPos + 4), 192, Math.max(46, yPos + 4));

  return Math.max(52, yPos + 10);
}

export function downloadProposalPdf(
  proposal: Proposal,
  items: ProposalItem[],
  client: Client | undefined,
  profile: UserProfile
) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = renderStudioHeader(doc, profile, 'PROPOSAL', proposal.proposalNumber);

  // Title & Client metadata block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...SLATE_TEXT);
  const titleLines = doc.splitTextToSize(proposal.title, 115);
  doc.text(titleLines, 18, y);

  // Right side summary meta
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED_TEXT);
  doc.text('Status:', 142, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...SLATE_TEXT);
  doc.text(proposal.status.toUpperCase(), 192, y, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...MUTED_TEXT);
  doc.text('Valid Until:', 142, y + 5.5);
  doc.setTextColor(...SLATE_TEXT);
  doc.text(formatShortDate(proposal.expirationDate), 192, y + 5.5, { align: 'right' });

  y += Math.max(titleLines.length * 6, 12) + 4;

  // Prepared For
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(18, y, 174, 24, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED_TEXT);
  doc.text('PREPARED FOR', 23, y + 6);

  doc.setFontSize(10.5);
  doc.setTextColor(...SLATE_TEXT);
  doc.text(client ? `${client.name}${client.company ? ` — ${client.company}` : ''}` : 'Client', 23, y + 12.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED_TEXT);
  doc.text([client?.email, client?.phone, client?.address].filter(Boolean).join(' · ') || '—', 23, y + 18.5);

  y += 32;

  // Scope of Work
  if (proposal.scopeOfWork) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    doc.text('Scope of Work', 18, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...SLATE_TEXT);
    const scopeLines = doc.splitTextToSize(proposal.scopeOfWork, 174);
    doc.text(scopeLines, 18, y);
    y += scopeLines.length * 4.6 + 6;
  }

  // Deliverables
  if (proposal.deliverables && proposal.deliverables.length > 0) {
    if (y > 240) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    doc.text('Key Deliverables', 18, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...SLATE_TEXT);
    proposal.deliverables.forEach((del) => {
      const wrapped = doc.splitTextToSize(`•  ${del}`, 170);
      doc.text(wrapped, 20, y);
      y += wrapped.length * 4.5 + 1;
    });
    y += 5;
  }

  // Timeline
  if (proposal.timeline) {
    if (y > 245) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    doc.text('Project Timeline', 18, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...SLATE_TEXT);
    const tlLines = doc.splitTextToSize(proposal.timeline, 174);
    doc.text(tlLines, 18, y);
    y += tlLines.length * 4.5 + 7;
  }

  // Pricing Breakdown Table
  const tableRows = items.map((item) => [
    item.description,
    String(item.quantity),
    formatCurrency(item.unitPrice, proposal.currency),
    formatCurrency(item.lineTotal, proposal.currency),
  ]);

  autoTable(doc, {
    startY: y,
    head: [['Description', 'Qty', 'Unit Price', 'Line Total']],
    body: tableRows.length > 0 ? tableRows : [[proposal.title, '1', formatCurrency(proposal.totalAmount, proposal.currency), formatCurrency(proposal.totalAmount, proposal.currency)]],
    foot: [['', '', 'Estimated Total', formatCurrency(proposal.totalAmount, proposal.currency)]],
    theme: 'grid',
    margin: { left: 18, right: 18 },
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: {
      textColor: SLATE_TEXT,
      fontSize: 9,
      lineColor: BORDER_COLOR,
    },
    footStyles: {
      fillColor: [248, 250, 252],
      textColor: NAVY,
      fontStyle: 'bold',
      fontSize: 10,
    },
    columnStyles: {
      1: { halign: 'right', cellWidth: 20 },
      2: { halign: 'right', cellWidth: 34 },
      3: { halign: 'right', cellWidth: 36 },
    },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 40;
  let termsY = finalY + 10;

  if (proposal.terms) {
    if (termsY > 250) {
      doc.addPage();
      termsY = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text('Terms & Conditions', 18, termsY);
    termsY += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...MUTED_TEXT);
    const termsLines = doc.splitTextToSize(proposal.terms, 174);
    doc.text(termsLines, 18, termsY);
  }

  doc.save(`${proposal.proposalNumber || 'proposal'}.pdf`);
}

export function downloadInvoicePdf(
  invoice: Invoice,
  items: InvoiceItem[],
  client: Client | undefined,
  profile: UserProfile
) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = renderStudioHeader(doc, profile, 'INVOICE', invoice.invoiceNumber);

  // Bill To & Dates Grid
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED_TEXT);
  doc.text('BILL TO', 18, y);

  doc.setFontSize(11);
  doc.setTextColor(...SLATE_TEXT);
  doc.text(client ? client.name : 'Client', 18, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED_TEXT);
  const billLines = [client?.company, client?.email, client?.phone, client?.address].filter(Boolean) as string[];
  let billY = y + 11.5;
  billLines.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, 95);
    doc.text(wrapped, 18, billY);
    billY += wrapped.length * 4.2;
  });

  // Right Invoice Meta
  const metaRows: [string, string][] = [
    ['Issue Date:', formatShortDate(invoice.issueDate)],
    ['Due Date:', formatShortDate(invoice.dueDate)],
    ['Status:', invoice.status.replace('_', ' ').toUpperCase()],
    ['Currency:', invoice.currency],
  ];
  let metaY = y;
  metaRows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED_TEXT);
    doc.text(label, 134, metaY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...SLATE_TEXT);
    doc.text(val, 192, metaY, { align: 'right' });
    metaY += 6;
  });

  y = Math.max(billY, metaY) + 8;

  const tableRows = items.map((item) => [
    item.description,
    String(item.quantity),
    formatCurrency(item.unitPrice, invoice.currency),
    formatCurrency(item.lineTotal, invoice.currency),
  ]);

  autoTable(doc, {
    startY: y,
    head: [['Item Description', 'Qty', 'Rate', 'Amount']],
    body: tableRows.length > 0 ? tableRows : [['Services Rendered', '1', formatCurrency(invoice.subtotal, invoice.currency), formatCurrency(invoice.subtotal, invoice.currency)]],
    theme: 'grid',
    margin: { left: 18, right: 18 },
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: {
      textColor: SLATE_TEXT,
      fontSize: 9,
      lineColor: BORDER_COLOR,
    },
    columnStyles: {
      1: { halign: 'right', cellWidth: 20 },
      2: { halign: 'right', cellWidth: 34 },
      3: { halign: 'right', cellWidth: 36 },
    },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 40;
  let summaryY = finalY + 8;

  const balanceDue = Math.max(0, invoice.totalAmount - invoice.amountPaid);

  const summaryRows: Array<[string, string, boolean?]> = [
    ['Subtotal', formatCurrency(invoice.subtotal, invoice.currency)],
    [`Tax (${invoice.taxRate}%)`, formatCurrency(invoice.taxAmount, invoice.currency)],
    ['Total', formatCurrency(invoice.totalAmount, invoice.currency), true],
    ['Amount Paid', formatCurrency(invoice.amountPaid, invoice.currency)],
    ['Balance Due', formatCurrency(balanceDue, invoice.currency), true],
  ];

  summaryRows.forEach(([label, val, bold]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10.5 : 9.5);
    doc.setTextColor(...(bold ? NAVY : MUTED_TEXT));
    doc.text(label, 128, summaryY);
    doc.setTextColor(...(bold ? PRIMARY : SLATE_TEXT));
    doc.text(val, 192, summaryY, { align: 'right' });
    summaryY += bold ? 6.5 : 5.5;
  });

  const notesText = invoice.notes || profile.defaultTerms;
  if (notesText) {
    let notesY = Math.max(finalY + 10, summaryY + 6);
    if (notesY > 255) {
      doc.addPage();
      notesY = 20;
    }
    doc.setDrawColor(...BORDER_COLOR);
    doc.line(18, notesY - 4, 192, notesY - 4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text('Payment Notes & Terms', 18, notesY + 2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...MUTED_TEXT);
    const wrapped = doc.splitTextToSize(notesText, 174);
    doc.text(wrapped, 18, notesY + 7);
  }

  doc.save(`${invoice.invoiceNumber || 'invoice'}.pdf`);
}
