import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { notifyPdfGenerated } from '../api';
import type { AppLanguage, AuthUser, GuideItemKind, TripGuide } from '../types/trip';
import { trackedAbsoluteLink } from './affiliateLink';
import { FAIRTRYP_LOGO_PDF_DATA_URL } from './logoData';

/** As fontes padrão do PDF (Helvetica) usam WinAnsi/Latin-1: converte símbolos fora desse conjunto. */
function clean(text: string): string {
  return text
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u20AC/g, ' EUR')
    .replace(/[\u2192\u203A]/g, '->')
    .replace(/\u2194/g, '<->')
    .replace(/\u2605/g, '*')
    .replace(/[^\u0009\u000A\u0020-\u007E\u00A0-\u00FF]/g, '');
}

const KIND_COLOR: Record<GuideItemKind, [number, number, number]> = {
  transporte: [28, 93, 153],
  alojamento: [28, 124, 84],
  atividade: [212, 101, 40],
  refeicao: [156, 107, 25],
  aviso: [166, 58, 43],
};

const KIND_LABEL: Record<GuideItemKind, string> = {
  transporte: 'TRANSPORTE',
  alojamento: 'ALOJAMENTO',
  atividade: 'PONTO TURISTICO',
  refeicao: 'REFEICAO',
  aviso: 'AVISO',
};

const NAVY: [number, number, number] = [15, 36, 64];
const CYAN: [number, number, number] = [12, 175, 213];
const ACCENT: [number, number, number] = [243, 147, 27];
const INK: [number, number, number] = [30, 41, 54];
const MUTED: [number, number, number] = [90, 102, 114];

/** Desenha um QR Code vetorial nítido (sem pixelização ao imprimir) diretamente no PDF. */
function drawVectorQrCode(doc: jsPDF, url: string, x: number, y: number, sizeMm: number): void {
  try {
    const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const pad = 1.6;
    const inner = sizeMm - pad * 2;
    const cell = inner / count;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(207, 229, 242);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, sizeMm, sizeMm, 1.8, 1.8, 'FD');

    doc.setFillColor(...NAVY);
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.modules.get(row, col)) {
          doc.rect(x + pad + col * cell, y + pad + row * cell, cell + 0.04, cell + 0.04, 'F');
        }
      }
    }
    doc.link(x, y, sizeMm, sizeMm, { url });
  } catch {
    // fallback silencioso se geração do QR falhar
  }
}

export function buildGuidePdf(guide: TripGuide, options?: { shareUrl?: string }): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210;
  const H = 297;
  const M = 15;
  const contentW = W - M * 2;
  let y = 0;

  const newPage = () => {
    doc.addPage();
    y = M + 4;
  };
  const ensure = (h: number) => {
    if (y + h > H - 18) newPage();
  };

  const sectionHeader = (label: string) => {
    ensure(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...NAVY);
    doc.text(clean(label), M, y);
    y += 2;
    doc.setDrawColor(...ACCENT);
    doc.setLineWidth(0.6);
    doc.line(M, y, M + 28, y);
    y += 6;
  };

  const writeParagraph = (
    text: string,
    x: number,
    width: number,
    size: number,
    style: 'normal' | 'bold',
    color: [number, number, number],
    lineH: number
  ) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(clean(text), width) as string[];
    for (const line of lines) {
      ensure(lineH);
      doc.text(line, x, y);
      y += lineH;
    }
  };

  /* ---- CABEÇALHO / CAPA ---- */
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, W, 46, 'F');
  doc.setFillColor(...CYAN);
  doc.rect(0, 46, W * 0.68, 2.2, 'F');
  doc.setFillColor(...ACCENT);
  doc.rect(W * 0.68, 46, W * 0.32, 2.2, 'F');

  // Emblema branco arredondado com o logo oficial FairTryp
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(M, 9, 26, 26, 4, 4, 'F');
  try {
    doc.addImage(FAIRTRYP_LOGO_PDF_DATA_URL, 'PNG', M + 1.5, 10.5, 23, 23);
  } catch {
    // fallback silencioso se ambiente não suportar imagem
  }

  const textX = M + 32;
  const headerW = contentW - 32;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(125, 224, 244);
  doc.text('FairTryp (fairtryp.com) - FLIGHTS & STAYS - ZERO FEES', textX, 15);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(255, 255, 255);
  const titleLines = doc.splitTextToSize(clean(guide.title), headerW) as string[];
  doc.text(titleLines[0] || '', textX, 25.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(220, 232, 242);
  doc.text(clean(guide.subtitle), textX, 34.5);
  y = 58;

  /* ---- SOBRE O DESTINO ---- */
  if (guide.cityOverview) {
    sectionHeader('Sobre o destino');
    writeParagraph(guide.cityOverview, M, contentW, 9.8, 'normal', INK, 4.8);
    y += 5;
  }

  /* ---- RESUMO LOGÍSTICO (TRANSPORTES, CHECK-IN/OUT, CUSTOS) ---- */
  sectionHeader('Resumo da viagem e reservas');
  const summaryLines = guide.summaryLines.flatMap((l) =>
    doc.splitTextToSize(clean(`- ${l}`), contentW - 8) as string[]
  );
  const boxH = summaryLines.length * 4.7 + 8;
  ensure(Math.min(boxH, 120));
  if (y + boxH <= H - 18) {
    doc.setFillColor(247, 244, 239);
    doc.setDrawColor(227, 220, 208);
    doc.roundedRect(M, y - 4, contentW, boxH, 2.5, 2.5, 'FD');
  }
  y += 1.5;
  for (const line of summaryLines) {
    ensure(5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.4);
    doc.setTextColor(...INK);
    doc.text(line, M + 4, y);
    y += 4.7;
  }
  y += 6;

  /* ---- AVISOS IMPORTANTES ---- */
  if (guide.warnings.length > 0) {
    ensure(18);
    doc.setFillColor(253, 240, 237);
    doc.setDrawColor(230, 179, 168);
    const warnLines = guide.warnings.flatMap((w) =>
      doc.splitTextToSize(clean(`! ${w}`), contentW - 8) as string[]
    );
    const warnH = warnLines.length * 4.6 + 11;
    ensure(warnH);
    doc.roundedRect(M, y - 4, contentW, warnH, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...KIND_COLOR.aviso);
    doc.text('Avisos de horario e check-in/out', M + 4, y + 1);
    y += 6;
    for (const line of warnLines) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      doc.setTextColor(110, 38, 28);
      doc.text(line, M + 4, y);
      y += 4.6;
    }
    y += 6;
  }

  /* ---- ROTEIRO DIA A DIA ---- */
  sectionHeader('Roteiro dia a dia (com horarios)');
  for (const day of guide.days) {
    ensure(24);
    doc.setFillColor(...NAVY);
    doc.roundedRect(M, y, contentW, 8.5, 1.8, 1.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.8);
    doc.setTextColor(255, 255, 255);
    doc.text(clean(day.heading), M + 3.5, y + 5.7);
    y += 13;

    for (const item of day.items) {
      const titleLines = doc.splitTextToSize(clean(item.title), contentW - 25) as string[];
      const detailLines = item.details
        ? (doc.splitTextToSize(clean(item.details), contentW - 25) as string[])
        : [];
      const blockH = 4 + titleLines.length * 4.6 + detailLines.length * 4.2 + 3;
      ensure(blockH);

      const color = KIND_COLOR[item.kind];
      doc.setFillColor(...color);
      doc.rect(M + 16, y - 3.5, 1.2, blockH - 2, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...NAVY);
      doc.text(clean(item.time), M, y);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(...color);
      doc.text(KIND_LABEL[item.kind], M + 20, y - 0.3);
      y += 4;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...INK);
      for (const l of titleLines) {
        doc.text(l, M + 20, y);
        y += 4.6;
      }

      if (detailLines.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(...MUTED);
        for (const l of detailLines) {
          doc.text(l, M + 20, y);
          y += 4.2;
        }
      }
      y += 3;
    }
    y += 3;
  }

  /* ---- PONTOS TURÍSTICOS ---- */
  if (guide.attractions.length > 0) {
    sectionHeader('Guia completo de pontos turisticos');
    for (const attr of guide.attractions) {
      const header = [
        attr.city ? `[${attr.city}]` : null,
        attr.name,
        attr.category ? `(${attr.category})` : null,
        attr.distanceKm != null ? `- ${attr.distanceKm} km do centro` : null,
      ]
        .filter(Boolean)
        .join(' ');
      const descLines = doc.splitTextToSize(clean(attr.description), contentW - 4) as string[];
      ensure(7 + descLines.length * 4.3);

      writeParagraph(header, M, contentW, 10.2, 'bold', NAVY, 4.8);
      writeParagraph(attr.description, M + 2, contentW - 2, 9, 'normal', MUTED, 4.3);
      y += 2.5;
    }
    y += 3;
  }

  /* ---- COMO CIRCULAR E GASTRONOMIA ---- */
  if (guide.gettingAround || guide.foodAndDrink) {
    sectionHeader('Informacao pratica local');
    if (guide.gettingAround) {
      writeParagraph('Como circular:', M, contentW, 10, 'bold', NAVY, 4.8);
      writeParagraph(guide.gettingAround, M + 2, contentW - 2, 9.2, 'normal', INK, 4.5);
      y += 3;
    }
    if (guide.foodAndDrink) {
      writeParagraph('Gastronomia e onde comer:', M, contentW, 10, 'bold', NAVY, 4.8);
      writeParagraph(guide.foodAndDrink, M + 2, contentW - 2, 9.2, 'normal', INK, 4.5);
      y += 3;
    }
  }

  /* ---- DICAS E LINKS DE RESERVA ---- */
  if (guide.tips.length > 0) {
    sectionHeader('Dicas uteis');
    for (const t of guide.tips) {
      writeParagraph(`- ${t}`, M + 1, contentW - 1, 9.4, 'normal', INK, 4.7);
      y += 1;
    }
    y += 3;
  }

  if (guide.extras && guide.extras.length > 0) {
    sectionHeader('Extras recomendados e bilhetes sem filas');
    for (const ex of guide.extras) {
      ensure(16);
      const header = ex.badge ? `${ex.title} [${ex.badge}]` : ex.title;
      writeParagraph(header, M, contentW, 9.6, 'bold', NAVY, 4.5);
      writeParagraph(ex.description, M + 2, contentW - 2, 8.6, 'normal', MUTED, 4.1);
      if (ex.promoCode) {
        writeParagraph(`Codigo promocional: ${ex.promoCode}`, M + 2, contentW - 2, 8.8, 'bold', [28, 124, 84], 4.2);
      }
      const tracked = trackedAbsoluteLink({
        url: ex.url,
        partner: ex.partner,
        category: ex.kind,
        city: ex.city,
      });
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(28, 93, 153);
      ensure(5);
      doc.textWithLink(clean(`${ex.ctaLabel} (${ex.partner}) -> Abrir`), M + 2, y, { url: tracked });
      y += 6;
    }
    y += 2;
  }

  if (guide.bookingLinks.length > 0) {
    sectionHeader('Links diretos das reservas escolhidas');
    for (const link of guide.bookingLinks) {
      ensure(10);
      writeParagraph(link.title, M, contentW, 9.2, 'bold', NAVY, 4.4);
      const tracked = trackedAbsoluteLink({
        url: link.url,
        partner: link.title.split('—')[1]?.trim() || link.title,
        category: /alojamento/i.test(link.title) ? 'lodging' : 'transport',
      });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(28, 93, 153);
      doc.textWithLink(clean('Abrir pagina oficial de reserva ->'), M + 2, y, { url: tracked });
      y += 5.5;
    }
  }

  /* ---- CARTÃO DE PARTILHA COM QR CODE FAIRTRYP ---- */
  const rawShareUrl = options?.shareUrl?.trim();
  const hasSpecificRoute = Boolean(rawShareUrl && rawShareUrl.startsWith('https://fairtryp.com/?') && rawShareUrl.length <= 125);
  const qrTargetUrl = hasSpecificRoute ? rawShareUrl! : 'https://fairtryp.com/?utm_source=pdf_qr';

  ensure(36);
  y += 2;
  const qrBoxTop = y;
  const qrBoxH = 30;
  doc.setFillColor(240, 249, 252);
  doc.setDrawColor(...CYAN);
  doc.setLineWidth(0.45);
  doc.roundedRect(M, qrBoxTop, contentW, qrBoxH, 2.8, 2.8, 'FD');

  drawVectorQrCode(doc, qrTargetUrl, M + 3, qrBoxTop + 3, 24);

  const qrTextX = M + 31;
  const qrTextW = contentW - 34;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.4);
  doc.setTextColor(...NAVY);
  doc.text(clean('Planeie ou partilhe a proxima viagem gratis em fairtryp.com'), qrTextX, qrBoxTop + 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...INK);
  const qrDesc = hasSpecificRoute
    ? 'Aponte a camara do telemovel para o QR Code para abrir esta rota no FairTryp: compare voos, comboios, autocarros e alojamentos sem taxas.'
    : 'Aponte a camara do telemovel para o QR Code para comparar voos, comboios, autocarros, alojamentos no mapa e gerar novos guias PDF sem taxas.';
  const qrDescLines = doc.splitTextToSize(clean(qrDesc), qrTextW) as string[];
  let qrY = qrBoxTop + 13.8;
  for (const line of qrDescLines.slice(0, 3)) {
    doc.text(line, qrTextX, qrY);
    qrY += 4.0;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.6);
  doc.setTextColor(28, 93, 153);
  doc.textWithLink('https://fairtryp.com - Flights & Stays - Zero Fees ->', qrTextX, qrBoxTop + 26.8, {
    url: qrTargetUrl,
  });

  y = qrBoxTop + qrBoxH + 4;

  ensure(12);
  y += 1;
  writeParagraph(guide.sourceNote, M, contentW, 7.8, 'normal', MUTED, 3.8);

  /* ---- RODAPÉ ---- */
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setDrawColor(227, 220, 208);
    doc.setLineWidth(0.3);
    doc.line(M, H - 13, W - M, H - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(135, 142, 150);
    doc.text(clean(`FairTryp (fairtryp.com) - ${guide.title}`), M, H - 8);
    doc.text(`Pagina ${p} de ${total}`, W - M, H - 8, { align: 'right' });
  }

  return doc;
}

export function downloadGuidePdf(
  guide: TripGuide,
  meta?: { user?: AuthUser | null; lang?: AppLanguage; routeLabel?: string; shareUrl?: string }
): void {
  const slug = clean(guide.title)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const filename = `fairtryp-${slug || 'guia-de-viagem'}.pdf`;
  const doc = buildGuidePdf(guide, { shareUrl: meta?.shareUrl });
  doc.save(filename);

  // Envia automaticamente cópia do PDF gerado para support@fairtryp.com em segundo plano
  try {
    const dataUri = doc.output('datauristring');
    const pdfBase64 = dataUri.split(',')[1] || '';
    if (pdfBase64) {
      const totalPrice =
        Math.round(((guide.costs.transport ?? 0) + (guide.costs.lodging ?? 0)) * 100) / 100;
      void notifyPdfGenerated({
        filename,
        pdfBase64,
        title: guide.title,
        subtitle: guide.subtitle,
        routeLabel: meta?.routeLabel,
        totalPrice,
        userEmail: meta?.user?.email,
        userName: meta?.user?.name,
        lang: meta?.lang || 'pt',
      }).catch(() => {
        // não bloqueia nem interrompe o download do utilizador
      });
    }
  } catch {
    // ignore
  }
}
