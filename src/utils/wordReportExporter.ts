import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  ImageRun,
  Packer,
  PageBreak,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableBorders,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlignTable,
  VerticalMergeType,
  WidthType,
  convertMillimetersToTwip,
} from 'docx';
import { AbsenPelatihItem, Anggota, EventLog } from '../types';
import { formatKelasAngka, formatNamaKapital } from './nameFormatter';
import { getStudentSignatureDataUrl } from './studentSignature';
import { getLogoDataUrl } from '../components/Logos';
import { enhanceSignatureDataUrl } from './signatureEnhancer';

export type ResolvedWordTemplate =
  | 'SMPN2_CIGOMBONG'
  | 'SDN_SUKAHARJA_01'
  | 'SDN_SUKAHARJA_03'
  | 'STANDARD';

export interface WordReportExportParams {
  resolvedTemplate: ResolvedWordTemplate;
  orientasiKertas: 'portrait' | 'landscape';
  namaSekolahFormatted: string;
  filterBulan: string;
  filterTahunAjaran: string;
  namaEkskul: string;
  pelatihName: string;
  pelatihNip: string;
  isCoachCollaboration: boolean;
  leadCoachName: string;
  leadCoachNip: string;
  partnerCoachName: string;
  partnerCoachNip: string;
  coachSignatureUrl: string;
  coach2SignatureUrl: string;
  includeAsistenPelatih: boolean;
  asistenName: string;
  asistenNip: string;
  asistenSignatureUrl: string;
  kepalaSekolahInfo: { nama: string; nip: string };
  padded5AgendaRows: Array<AbsenPelatihItem | null>;
  padded7AgendaRows: Array<AbsenPelatihItem | null>;
  sukaharjaMeetings: Array<Partial<AbsenPelatihItem> & { index?: number }>;
  anggotaPages: Array<{
    members: Array<Anggota | null>;
    pageIndex: number;
    startNo: number;
    totalInPage: number;
  }>;
  sukaharjaAnggotaPages: Array<{
    left: Array<Anggota | null>;
    right: Array<Anggota | null>;
    pageIndex: number;
    startNo: number;
  }>;
  schoolEvents: EventLog[];
  activeEventPhotos: EventLog[];
  documentationItems: AbsenPelatihItem[];
  studentSignatureScale?: number;
  signatureThicknessPercent?: number;
  coachSignatureThicknessPercent?: number;
  getStudentAttendanceStatus: (
    student: Anggota | null,
    kolomIndex: number
  ) => { isPresent: boolean; label: string; customSig: string | null };
}

interface ResolvedImage {
  data: Uint8Array;
  width: number;
  height: number;
}

const FONT_FAMILY = 'Times New Roman';
const BLACK_BORDER = { style: BorderStyle.SINGLE, size: 4, color: '000000' } as const;
const LIGHT_BORDER = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' } as const;
const TABLE_BLACK_BORDERS = {
  top: BLACK_BORDER,
  bottom: BLACK_BORDER,
  left: BLACK_BORDER,
  right: BLACK_BORDER,
  insideHorizontal: BLACK_BORDER,
  insideVertical: BLACK_BORDER,
};
const CELL_PAD_COMPACT = { top: 30, bottom: 30, left: 60, right: 60 };
const CELL_PAD_NORMAL = { top: 65, bottom: 65, left: 85, right: 85 };

function fitDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  if (!naturalWidth || !naturalHeight) {
    return { width: maxWidth, height: maxHeight };
  }
  const scale = Math.min(maxWidth / naturalWidth, maxHeight / naturalHeight);
  return {
    width: Math.max(8, Math.round(naturalWidth * scale)),
    height: Math.max(8, Math.round(naturalHeight * scale)),
  };
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64Index = dataUrl.indexOf('base64,');
  if (base64Index >= 0) {
    const base64 = dataUrl.slice(base64Index + 7);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  const commaIndex = dataUrl.indexOf(',');
  const raw = commaIndex >= 0 ? decodeURIComponent(dataUrl.slice(commaIndex + 1)) : dataUrl;
  return new TextEncoder().encode(raw);
}

function createImageResolver(defaultThicknessPercent = 100) {
  const cache = new Map<string, Promise<ResolvedImage | null>>();

  return (
    src: string | undefined | null,
    maxWidth: number,
    maxHeight: number,
    isSignature = false,
    thicknessOverride?: number
  ): Promise<ResolvedImage | null> => {
    if (!src) return Promise.resolve(null);
    const effThickness = thicknessOverride ?? defaultThicknessPercent;
    const cacheKey = `${src}::${maxWidth}x${maxHeight}::${isSignature ? `sig-${effThickness}` : 'img'}`;
    const existing = cache.get(cacheKey);
    if (existing) return existing;

    const promise = (async (): Promise<ResolvedImage | null> => {
      try {
        const finalSrc = isSignature ? await enhanceSignatureDataUrl(src, effThickness) : src;
        if (!finalSrc) return null;

        const img = new Image();
        if (!finalSrc.startsWith('data:')) {
          img.crossOrigin = 'anonymous';
        }

        const loaded = await new Promise<boolean>((resolve) => {
          img.onload = () => resolve(true);
          img.onerror = () => resolve(false);
          img.src = finalSrc;
        });

        if (loaded && img.naturalWidth > 0 && img.naturalHeight > 0) {
          const fitted = fitDimensions(img.naturalWidth, img.naturalHeight, maxWidth, maxHeight);
          const scale = finalSrc.startsWith('data:image/svg') ? 2 : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const pngDataUrl = canvas.toDataURL('image/png');
            return {
              data: dataUrlToUint8Array(pngDataUrl),
              width: fitted.width,
              height: fitted.height,
            };
          }
        }

        // Direct fallback for raster data URLs
        if (src.startsWith('data:image/png') || src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg')) {
          return {
            data: dataUrlToUint8Array(src),
            width: maxWidth,
            height: maxHeight,
          };
        }

        return null;
      } catch {
        return null;
      }
    })();

    cache.set(cacheKey, promise);
    return promise;
  };
}

function makeText(
  text: string,
  options?: {
    bold?: boolean;
    italics?: boolean;
    sizePt?: number;
    color?: string;
    underline?: boolean;
  }
): TextRun {
  return new TextRun({
    text,
    font: FONT_FAMILY,
    bold: options?.bold ?? false,
    italics: options?.italics ?? false,
    size: Math.round((options?.sizePt ?? 10) * 2),
    color: options?.color ?? '000000',
    underline: options?.underline ? { type: UnderlineType.SINGLE } : undefined,
  });
}

function makePara(
  text: string,
  options?: {
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    bold?: boolean;
    italics?: boolean;
    sizePt?: number;
    color?: string;
    underline?: boolean;
    afterTwips?: number;
    beforeTwips?: number;
  }
): Paragraph {
  return new Paragraph({
    alignment: options?.align ?? AlignmentType.LEFT,
    spacing: {
      before: options?.beforeTwips ?? 0,
      after: options?.afterTwips ?? 30,
      line: 240,
    },
    children: [
      makeText(text, {
        bold: options?.bold,
        italics: options?.italics,
        sizePt: options?.sizePt,
        color: options?.color,
        underline: options?.underline,
      }),
    ],
  });
}

function makeImagePara(
  resolved: ResolvedImage | null,
  align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.CENTER,
  afterTwips = 10
): Paragraph {
  if (!resolved) {
    return makePara('', { align, afterTwips });
  }
  return new Paragraph({
    alignment: align,
    spacing: { before: 0, after: afterTwips },
    children: [
      new ImageRun({
        type: 'png',
        data: resolved.data,
        transformation: {
          width: resolved.width,
          height: resolved.height,
        },
      }),
    ],
  });
}

function splitCols(totalTwips: number, weights: number[]): number[] {
  const sum = weights.reduce((acc, w) => acc + w, 0);
  const cols = weights.map((w) => Math.floor((totalTwips * w) / sum));
  const diff = totalTwips - cols.reduce((acc, c) => acc + c, 0);
  if (cols.length > 0) {
    cols[cols.length - 1] += diff;
  }
  return cols;
}

function makePageBreakPara(): Paragraph {
  return new Paragraph({
    spacing: { before: 0, after: 0 },
    children: [new PageBreak()],
  });
}

export async function exportReportToWord(params: WordReportExportParams): Promise<void> {
  const {
    resolvedTemplate,
    orientasiKertas,
    namaSekolahFormatted,
    filterBulan,
    filterTahunAjaran,
    namaEkskul,
    pelatihName,
    pelatihNip,
    isCoachCollaboration,
    leadCoachName,
    leadCoachNip,
    partnerCoachName,
    partnerCoachNip,
    coachSignatureUrl,
    coach2SignatureUrl,
    includeAsistenPelatih,
    asistenName,
    asistenNip,
    asistenSignatureUrl,
    kepalaSekolahInfo,
    padded5AgendaRows,
    padded7AgendaRows,
    sukaharjaMeetings,
    anggotaPages,
    sukaharjaAnggotaPages,
    schoolEvents,
    activeEventPhotos,
    documentationItems,
    studentSignatureScale = 115,
    signatureThicknessPercent = 100,
    coachSignatureThicknessPercent,
    getStudentAttendanceStatus,
  } = params;

  const isLandscape = orientasiKertas === 'landscape';
  const marginMm = 14;
  const pageWidthMm = isLandscape ? 297 : 210;
  const contentWidthTwips = convertMillimetersToTwip(pageWidthMm - marginMm * 2);
  const sigThickness = Math.max(50, Math.min(200, Math.round(signatureThicknessPercent)));
  const coachThickness = Math.max(
    50,
    Math.min(200, Math.round(coachSignatureThicknessPercent ?? signatureThicknessPercent))
  );
  const resolveImg = createImageResolver(sigThickness);

  const sigScale = Math.max(0.5, Math.min(1.6, studentSignatureScale / 100));
  const getStudentWordSigBox = (cellWidthTwips: number, baseHeightPx: number) => {
    const innerCellW = Math.max(24, Math.floor(cellWidthTwips / 15) - 6);
    const targetW = Math.min(innerCellW, Math.round(innerCellW * 0.85 * sigScale));
    const targetH = Math.min(25, Math.max(12, Math.round(baseHeightPx * 0.88 * sigScale)));
    return { w: targetW, h: targetH };
  };

  const [coachSig1Img, coachSig2Img, asistenSigImg, tutWuriImg, marchingLogoImg] = await Promise.all([
    resolveImg(coachSignatureUrl, 124, 52, true, coachThickness),
    resolveImg(coach2SignatureUrl, 124, 52, true, coachThickness),
    resolveImg(asistenSignatureUrl, 124, 52, true, coachThickness),
    resolveImg(getLogoDataUrl('tutwuri'), 54, 54),
    resolveImg(getLogoDataUrl('marching'), 54, 54),
  ]);

  const children: Array<Paragraph | Table> = [];

  // Helper: Right-aligned coach signature block (SMPN 2 Cigombong)
  const buildCigombongSignatureBlock = (): Table => {
    if (isCoachCollaboration) {
      const colWidths = splitCols(contentWidthTwips, [44, 28, 28]);
      return new Table({
        width: { size: contentWidthTwips, type: WidthType.DXA },
        columnWidths: colWidths,
        layout: TableLayoutType.FIXED,
        borders: TableBorders.NONE,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({ width: { size: colWidths[0], type: WidthType.DXA }, children: [makePara('')] }),
              new TableCell({
                columnSpan: 2,
                width: { size: colWidths[1] + colWidths[2], type: WidthType.DXA },
                children: [
                  makePara('Cigombong, ......................................', { align: AlignmentType.RIGHT, sizePt: 9.5, afterTwips: 30 }),
                  makePara('TIM PELATIH EKSTRAKURIKULER', { align: AlignmentType.CENTER, bold: true, sizePt: 9.5, afterTwips: 40 }),
                ],
              }),
            ],
          }),
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({ width: { size: colWidths[0], type: WidthType.DXA }, children: [makePara('')] }),
              new TableCell({
                width: { size: colWidths[1], type: WidthType.DXA },
                children: [
                  makePara('Pelatih', { align: AlignmentType.CENTER, bold: true, sizePt: 9, afterTwips: 40 }),
                  makeImagePara(coachSig1Img, AlignmentType.CENTER, 30),
                  makePara(`(${leadCoachName})`, { align: AlignmentType.CENTER, bold: true, sizePt: 9.5, afterTwips: 10 }),
                  ...(leadCoachNip ? [makePara(`NIP/NUPTK. ${leadCoachNip}`, { align: AlignmentType.CENTER, sizePt: 8.5, afterTwips: 0 })] : []),
                ],
              }),
              new TableCell({
                width: { size: colWidths[2], type: WidthType.DXA },
                children: [
                  makePara('Pelatih', { align: AlignmentType.CENTER, bold: true, sizePt: 9, afterTwips: 40 }),
                  makeImagePara(coachSig2Img, AlignmentType.CENTER, 30),
                  makePara(`(${partnerCoachName})`, { align: AlignmentType.CENTER, bold: true, sizePt: 9.5, afterTwips: 10 }),
                  ...(partnerCoachNip ? [makePara(`NIP/NUPTK. ${partnerCoachNip}`, { align: AlignmentType.CENTER, sizePt: 8.5, afterTwips: 0 })] : []),
                ],
              }),
            ],
          }),
        ],
      });
    }

    if (includeAsistenPelatih) {
      const colWidths = splitCols(contentWidthTwips, [44, 28, 28]);
      return new Table({
        width: { size: contentWidthTwips, type: WidthType.DXA },
        columnWidths: colWidths,
        layout: TableLayoutType.FIXED,
        borders: TableBorders.NONE,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({ width: { size: colWidths[0], type: WidthType.DXA }, children: [makePara('')] }),
              new TableCell({
                columnSpan: 2,
                width: { size: colWidths[1] + colWidths[2], type: WidthType.DXA },
                children: [
                  makePara('Cigombong, ......................................', { align: AlignmentType.RIGHT, sizePt: 9.5, afterTwips: 30 }),
                  makePara('TIM PELATIH EKSTRAKURIKULER', { align: AlignmentType.CENTER, bold: true, sizePt: 9.5, afterTwips: 40 }),
                ],
              }),
            ],
          }),
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({ width: { size: colWidths[0], type: WidthType.DXA }, children: [makePara('')] }),
              new TableCell({
                width: { size: colWidths[1], type: WidthType.DXA },
                children: [
                  makePara('Pelatih', { align: AlignmentType.CENTER, bold: true, sizePt: 9, afterTwips: 40 }),
                  makeImagePara(coachSig1Img, AlignmentType.CENTER, 30),
                  makePara(`(${pelatihName})`, { align: AlignmentType.CENTER, bold: true, sizePt: 9.5, afterTwips: 10 }),
                  ...(pelatihNip ? [makePara(`NIP/NUPTK. ${pelatihNip}`, { align: AlignmentType.CENTER, sizePt: 8.5, afterTwips: 0 })] : []),
                ],
              }),
              new TableCell({
                width: { size: colWidths[2], type: WidthType.DXA },
                children: [
                  makePara('Asisten Pelatih', { align: AlignmentType.CENTER, bold: true, sizePt: 9, afterTwips: 40 }),
                  makeImagePara(asistenSigImg, AlignmentType.CENTER, 30),
                  makePara(`(${asistenName})`, { align: AlignmentType.CENTER, bold: true, sizePt: 9.5, afterTwips: 10 }),
                  ...(asistenNip ? [makePara(`NIP/NUPTK. ${asistenNip}`, { align: AlignmentType.CENTER, sizePt: 8.5, afterTwips: 0 })] : []),
                ],
              }),
            ],
          }),
        ],
      });
    }

    const colWidths = splitCols(contentWidthTwips, [58, 42]);
    return new Table({
      width: { size: contentWidthTwips, type: WidthType.DXA },
      columnWidths: colWidths,
      layout: TableLayoutType.FIXED,
      borders: TableBorders.NONE,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({ width: { size: colWidths[0], type: WidthType.DXA }, children: [makePara('')] }),
            new TableCell({
              width: { size: colWidths[1], type: WidthType.DXA },
              children: [
                makePara('Cigombong, ......................................', { align: AlignmentType.CENTER, sizePt: 9.5, afterTwips: 20 }),
                makePara('Pelatih Ekstrakurikuler', { align: AlignmentType.CENTER, bold: true, sizePt: 9.5, afterTwips: 30 }),
                makeImagePara(coachSig1Img, AlignmentType.CENTER, 30),
                makePara(`(${pelatihName})`, { align: AlignmentType.CENTER, bold: true, sizePt: 9.5, afterTwips: 10 }),
                ...(pelatihNip ? [makePara(`NIP/NUPTK. ${pelatihNip}`, { align: AlignmentType.CENTER, sizePt: 8.5, afterTwips: 0 })] : []),
              ],
            }),
          ],
        }),
      ],
    });
  };

  // Helper: Headmaster (left) + Coach/Team (right) signature block (Sukaharja & Standard)
  const buildHeadmasterAndCoachSignatureBlock = (schoolTitle: string, isStandard = false): Table => {
    const leftCellParagraphs = [
      makePara(isStandard ? 'Mengetahui,' : 'MENGETAHUI,', { sizePt: 9, afterTwips: 15 }),
      makePara(isStandard ? `Kepala ${schoolTitle}` : `KEPALA ${schoolTitle}`, { sizePt: 9, afterTwips: 420 }),
      makePara(kepalaSekolahInfo.nama || 'Kepala Sekolah', { bold: true, underline: true, sizePt: 9, afterTwips: 15 }),
      makePara(`NIP. ${kepalaSekolahInfo.nip || '................................................'}`, { sizePt: 8.5, afterTwips: 0 }),
    ];

    if (isCoachCollaboration) {
      const colWidths = splitCols(contentWidthTwips, [44, 28, 28]);
      return new Table({
        width: { size: contentWidthTwips, type: WidthType.DXA },
        columnWidths: colWidths,
        layout: TableLayoutType.FIXED,
        borders: TableBorders.NONE,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                rowSpan: 2,
                width: { size: colWidths[0], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.TOP,
                children: leftCellParagraphs,
              }),
              new TableCell({
                columnSpan: 2,
                width: { size: colWidths[1] + colWidths[2], type: WidthType.DXA },
                children: [
                  makePara(
                    isStandard ? 'TIM PELATIH EKSTRAKURIKULER' : 'TIM PELATIH / PEMBIMBING',
                    { align: AlignmentType.CENTER, bold: true, sizePt: 9, afterTwips: 30 }
                  ),
                ],
              }),
            ],
          }),
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: colWidths[1], type: WidthType.DXA },
                children: [
                  makePara('Pelatih', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 30 }),
                  makeImagePara(coachSig1Img, AlignmentType.CENTER, 20),
                  makePara(`(${leadCoachName})`, { align: AlignmentType.CENTER, bold: true, sizePt: 9, afterTwips: 10 }),
                  makePara(`NIP/NUPTK. ${leadCoachNip || '....................'}`, { align: AlignmentType.CENTER, sizePt: 8, afterTwips: 0 }),
                ],
              }),
              new TableCell({
                width: { size: colWidths[2], type: WidthType.DXA },
                children: [
                  makePara('Pelatih', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 30 }),
                  makeImagePara(coachSig2Img, AlignmentType.CENTER, 20),
                  makePara(`(${partnerCoachName})`, { align: AlignmentType.CENTER, bold: true, sizePt: 9, afterTwips: 10 }),
                  makePara(`NIP/NUPTK. ${partnerCoachNip || '....................'}`, { align: AlignmentType.CENTER, sizePt: 8, afterTwips: 0 }),
                ],
              }),
            ],
          }),
        ],
      });
    }

    if (includeAsistenPelatih) {
      const colWidths = splitCols(contentWidthTwips, [44, 28, 28]);
      return new Table({
        width: { size: contentWidthTwips, type: WidthType.DXA },
        columnWidths: colWidths,
        layout: TableLayoutType.FIXED,
        borders: TableBorders.NONE,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                rowSpan: 2,
                width: { size: colWidths[0], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.TOP,
                children: leftCellParagraphs,
              }),
              new TableCell({
                columnSpan: 2,
                width: { size: colWidths[1] + colWidths[2], type: WidthType.DXA },
                children: [
                  makePara(
                    isStandard ? 'TIM PELATIH EKSTRAKURIKULER' : 'TIM PELATIH / PEMBIMBING',
                    { align: AlignmentType.CENTER, bold: true, sizePt: 9, afterTwips: 30 }
                  ),
                ],
              }),
            ],
          }),
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: colWidths[1], type: WidthType.DXA },
                children: [
                  makePara('Pelatih', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 30 }),
                  makeImagePara(coachSig1Img, AlignmentType.CENTER, 20),
                  makePara(`(${pelatihName})`, { align: AlignmentType.CENTER, bold: true, sizePt: 9, afterTwips: 10 }),
                  makePara(`NIP/NUPTK. ${pelatihNip || '....................'}`, { align: AlignmentType.CENTER, sizePt: 8, afterTwips: 0 }),
                ],
              }),
              new TableCell({
                width: { size: colWidths[2], type: WidthType.DXA },
                children: [
                  makePara('Asisten Pelatih', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 30 }),
                  makeImagePara(asistenSigImg, AlignmentType.CENTER, 20),
                  makePara(`(${asistenName})`, { align: AlignmentType.CENTER, bold: true, sizePt: 9, afterTwips: 10 }),
                  makePara(`NIP/NUPTK. ${asistenNip || '....................'}`, { align: AlignmentType.CENTER, sizePt: 8, afterTwips: 0 }),
                ],
              }),
            ],
          }),
        ],
      });
    }

    const colWidths = splitCols(contentWidthTwips, [55, 45]);
    return new Table({
      width: { size: contentWidthTwips, type: WidthType.DXA },
      columnWidths: colWidths,
      layout: TableLayoutType.FIXED,
      borders: TableBorders.NONE,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: colWidths[0], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.TOP,
              children: leftCellParagraphs,
            }),
            new TableCell({
              width: { size: colWidths[1], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.TOP,
              children: [
                makePara(isStandard ? 'Pelatih Ekstrakurikuler' : 'PEMBIMBING', { align: AlignmentType.CENTER, sizePt: 9, afterTwips: 30 }),
                makeImagePara(coachSig1Img, AlignmentType.CENTER, 20),
                makePara(`(${pelatihName})`, { align: AlignmentType.CENTER, bold: true, underline: true, sizePt: 9, afterTwips: 10 }),
                makePara(`NIP/NUPTK. ${pelatihNip || '....................'}`, { align: AlignmentType.CENTER, sizePt: 8.5, afterTwips: 0 }),
              ],
            }),
          ],
        }),
      ],
    });
  };

  // =========================================================================
  // TEMPLATE 1: SMPN 2 CIGOMBONG
  // =========================================================================
  if (resolvedTemplate === 'SMPN2_CIGOMBONG') {
    children.push(
      makePara('LAPORAN KEGIATAN EKSTRAKURIKULER', { align: AlignmentType.CENTER, bold: true, sizePt: 12, afterTwips: 20 }),
      makePara('SMP NEGERI 2 CIGOMBONG KABUPATEN BOGOR', { align: AlignmentType.CENTER, bold: true, sizePt: 11.5, afterTwips: 20 }),
      makePara(`TAHUN PELAJARAN ${filterTahunAjaran}`, { align: AlignmentType.CENTER, bold: true, sizePt: 11.5, afterTwips: 220 }),
      makePara(`NAMA EKSTRAKURIKULER : ${namaEkskul}`, { bold: true, sizePt: 10, afterTwips: 140 })
    );

    const agendaCols = splitCols(contentWidthTwips, [12, 23, 40, 25]);
    const agendaTableRows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: ['Minggu Ke-', 'Tanggal', 'Materi Kegiatan', 'Tanda Tangan Pelatih'].map((heading, idx) =>
          new TableCell({
            width: { size: agendaCols[idx], type: WidthType.DXA },
            verticalAlign: VerticalAlignTable.CENTER,
            margins: CELL_PAD_NORMAL,
            shading: { fill: 'F1F5F9', type: ShadingType.CLEAR, color: 'auto' },
            children: [makePara(heading, { align: AlignmentType.CENTER, bold: true, sizePt: 9.5, afterTwips: 0 })],
          })
        ),
      }),
    ];

    for (let idx = 0; idx < padded5AgendaRows.length; idx++) {
      const row = padded5AgendaRows[idx];
      const sig1Src = row?.parafPelatihUrl || (row ? coachSignatureUrl : '');
      const sig2Src = row?.parafPelatih2Url || (isCoachCollaboration && row ? coach2SignatureUrl : '');
      const [sig1Img, sig2Img] = await Promise.all([
        resolveImg(sig1Src, 76, 36, true, coachThickness),
        resolveImg(sig2Src, 76, 36, true, coachThickness),
      ]);

      const sigCellChildren: Array<Paragraph | Table> = [];
      if (sig1Img && sig2Img) {
        const halfWidth = Math.floor((agendaCols[3] - 160) / 2);
        sigCellChildren.push(
          new Table({
            width: { size: halfWidth * 2, type: WidthType.DXA },
            columnWidths: [halfWidth, halfWidth],
            layout: TableLayoutType.FIXED,
            borders: TableBorders.NONE,
            rows: [
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: halfWidth, type: WidthType.DXA },
                    children: [
                      makeImagePara(sig1Img, AlignmentType.CENTER, 10),
                      makePara(row?.pelatihNama || leadCoachName, { align: AlignmentType.CENTER, bold: true, sizePt: 7, afterTwips: 0 }),
                    ],
                  }),
                  new TableCell({
                    width: { size: halfWidth, type: WidthType.DXA },
                    children: [
                      makeImagePara(sig2Img, AlignmentType.CENTER, 10),
                      makePara(row?.pelatih2Nama || partnerCoachName, { align: AlignmentType.CENTER, bold: true, sizePt: 7, afterTwips: 0 }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          makePara('', { afterTwips: 0 })
        );
      } else if (sig1Img) {
        sigCellChildren.push(makeImagePara(sig1Img, AlignmentType.CENTER, 10));
        if (row?.pelatihNama) {
          sigCellChildren.push(makePara(row.pelatihNama, { align: AlignmentType.CENTER, sizePt: 7.5, color: '334155', afterTwips: 0 }));
        }
      } else if (sig2Img) {
        sigCellChildren.push(makeImagePara(sig2Img, AlignmentType.CENTER, 10));
      } else {
        sigCellChildren.push(makePara('', { afterTwips: 0 }));
      }

      if (row?.statusVerifikasiAdmin === 'diverifikasi') {
        sigCellChildren.push(makePara('✓ Terverifikasi Admin', { align: AlignmentType.CENTER, bold: true, sizePt: 7, color: '065F46', afterTwips: 0 }));
      }

      agendaTableRows.push(
        new TableRow({
          cantSplit: true,
          height: { value: 900, rule: HeightRule.ATLEAST },
          children: [
            new TableCell({
              width: { size: agendaCols[0], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_NORMAL,
              children: [makePara(String(idx + 1), { align: AlignmentType.CENTER, bold: true, sizePt: 10, afterTwips: 0 })],
            }),
            new TableCell({
              width: { size: agendaCols[1], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_NORMAL,
              children: [makePara(row?.hariTanggalFormat || row?.tanggal || '', { align: AlignmentType.CENTER, sizePt: 9.5, afterTwips: 0 })],
            }),
            new TableCell({
              width: { size: agendaCols[2], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_NORMAL,
              children: [makePara(row?.materiPokok || '', { align: AlignmentType.CENTER, sizePt: 9.5, afterTwips: 0 })],
            }),
            new TableCell({
              width: { size: agendaCols[3], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              children: sigCellChildren,
            }),
          ],
        })
      );
    }

    children.push(
      new Table({
        width: { size: contentWidthTwips, type: WidthType.DXA },
        columnWidths: agendaCols,
        layout: TableLayoutType.FIXED,
        borders: TABLE_BLACK_BORDERS,
        rows: agendaTableRows,
      }),
      makePara('', { afterTwips: 200 }),
      buildCigombongSignatureBlock()
    );

    // Pages 2+: Daftar Hadir Peserta (30 per A4 page)
    const studentCols = splitCols(contentWidthTwips, [6, 33, 11, 10, 10, 10, 10, 10]);
    const cigSigBox = getStudentWordSigBox(studentCols[3], 21);
    for (const page of anggotaPages) {
      children.push(
        makePageBreakPara(),
        makePara('DAFTAR HADIR PESERTA EKSTRAKURIKULER', { align: AlignmentType.CENTER, bold: true, sizePt: 11.5, afterTwips: 15 }),
        makePara('SMP NEGERI 2 CIGOMBONG KABUPATEN BOGOR', { align: AlignmentType.CENTER, bold: true, sizePt: 11, afterTwips: 15 }),
        makePara(`TAHUN PELAJARAN ${filterTahunAjaran}`, { align: AlignmentType.CENTER, bold: true, sizePt: 11, afterTwips: 120 })
      );

      const metaCols = splitCols(contentWidthTwips, [50, 50]);
      children.push(
        new Table({
          width: { size: contentWidthTwips, type: WidthType.DXA },
          columnWidths: metaCols,
          layout: TableLayoutType.FIXED,
          borders: TableBorders.NONE,
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: metaCols[0], type: WidthType.DXA },
                  children: [makePara(`Bulan : ${filterBulan}`, { bold: true, sizePt: 9.5, afterTwips: 40 })],
                }),
                new TableCell({
                  width: { size: metaCols[1], type: WidthType.DXA },
                  children: [makePara(`Nama Ekstrakurikuler : ${namaEkskul}`, { align: AlignmentType.RIGHT, bold: true, sizePt: 9.5, afterTwips: 40 })],
                }),
              ],
            }),
          ],
        }),
        makePara('', { afterTwips: 20 })
      );

      const attendanceRows: TableRow[] = [
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: [
            new TableCell({
              verticalMerge: VerticalMergeType.RESTART,
              width: { size: studentCols[0], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              children: [makePara('No.', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
            }),
            new TableCell({
              verticalMerge: VerticalMergeType.RESTART,
              width: { size: studentCols[1], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              children: [makePara('Nama Anggota', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
            }),
            new TableCell({
              verticalMerge: VerticalMergeType.RESTART,
              width: { size: studentCols[2], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              children: [makePara('Kelas', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
            }),
            new TableCell({
              columnSpan: 5,
              width: { size: studentCols.slice(3).reduce((a, b) => a + b, 0), type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              children: [makePara('Tanggal/Tanda Tangan', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
            }),
          ],
        }),
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: [
            new TableCell({ verticalMerge: VerticalMergeType.CONTINUE, width: { size: studentCols[0], type: WidthType.DXA }, children: [makePara('', { afterTwips: 0 })] }),
            new TableCell({ verticalMerge: VerticalMergeType.CONTINUE, width: { size: studentCols[1], type: WidthType.DXA }, children: [makePara('', { afterTwips: 0 })] }),
            new TableCell({ verticalMerge: VerticalMergeType.CONTINUE, width: { size: studentCols[2], type: WidthType.DXA }, children: [makePara('', { afterTwips: 0 })] }),
            ...[1, 2, 3, 4, 5].map((num, idx) =>
              new TableCell({
                width: { size: studentCols[3 + idx], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: CELL_PAD_COMPACT,
                children: [makePara(String(num), { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
              })
            ),
          ],
        }),
      ];

      for (let idx = 0; idx < page.members.length; idx++) {
        const student = page.members[idx];
        const no = page.startNo + idx;
        const sigResolved = await Promise.all(
          [1, 2, 3, 4, 5].map(async (col) => {
            if (!student) return { img: null as ResolvedImage | null, label: '' };
            const st = getStudentAttendanceStatus(student, col);
            if (!st.isPresent) return { img: null as ResolvedImage | null, label: st.label || '' };
            const sigSrc = st.customSig || student.signatureUrl || getStudentSignatureDataUrl(student.nama, col, sigThickness);
            const img = await resolveImg(sigSrc, cigSigBox.w, cigSigBox.h, true);
            return { img, label: '' };
          })
        );

        attendanceRows.push(
          new TableRow({
            cantSplit: true,
            height: { value: 330, rule: HeightRule.ATLEAST },
            children: [
              new TableCell({
                width: { size: studentCols[0], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: CELL_PAD_COMPACT,
                children: [makePara(student ? String(no) : '', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
              }),
              new TableCell({
                width: { size: studentCols[1], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: CELL_PAD_COMPACT,
                children: [makePara(student ? formatNamaKapital(student.nama) : '', { align: AlignmentType.CENTER, sizePt: 8.5, afterTwips: 0 })],
              }),
              new TableCell({
                width: { size: studentCols[2], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: CELL_PAD_COMPACT,
                children: [makePara(student?.kelas ? formatKelasAngka(student.kelas) : '', { align: AlignmentType.CENTER, sizePt: 8.5, afterTwips: 0 })],
              }),
              ...sigResolved.map((cell, cIdx) =>
                new TableCell({
                  width: { size: studentCols[3 + cIdx], type: WidthType.DXA },
                  verticalAlign: VerticalAlignTable.CENTER,
                  margins: { top: 8, bottom: 8, left: 15, right: 15 },
                  children: [
                    cell.img
                      ? makeImagePara(cell.img, AlignmentType.CENTER, 0)
                      : makePara(cell.label, { align: AlignmentType.CENTER, bold: true, sizePt: 8, afterTwips: 0 }),
                  ],
                })
              ),
            ],
          })
        );
      }

      children.push(
        new Table({
          width: { size: contentWidthTwips, type: WidthType.DXA },
          columnWidths: studentCols,
          layout: TableLayoutType.FIXED,
          borders: TABLE_BLACK_BORDERS,
          rows: attendanceRows,
        }),
        makePara('', { afterTwips: 120 }),
        buildCigombongSignatureBlock()
      );
    }
  }
  // =========================================================================
  // TEMPLATE 2 & 3: SDN SUKAHARJA 01 & SDN SUKAHARJA 03
  // =========================================================================
  else if (resolvedTemplate === 'SDN_SUKAHARJA_01' || resolvedTemplate === 'SDN_SUKAHARJA_03') {
    const schoolTitle = resolvedTemplate === 'SDN_SUKAHARJA_01' ? 'SDN SUKAHARJA 01' : 'SDN SUKAHARJA 03';
    let isFirstSheet = true;

    for (let mIdx = 0; mIdx < sukaharjaMeetings.length; mIdx++) {
      const meeting = sukaharjaMeetings[mIdx];
      const meetingCol = (meeting.index !== undefined ? meeting.index : mIdx) + 1;

      for (const sheet of sukaharjaAnggotaPages) {
        if (!isFirstSheet) {
          children.push(makePageBreakPara());
        }
        isFirstSheet = false;

        children.push(
          makePara('DAFTAR HADIR KEGIATAN EKSTRAKURIKULER DRUMBAND', { align: AlignmentType.CENTER, bold: true, sizePt: 11, afterTwips: 15 }),
          makePara(schoolTitle, { align: AlignmentType.CENTER, bold: true, sizePt: 11, afterTwips: 15 }),
          makePara(`TAHUN PELAJARAN ${filterTahunAjaran}`, { align: AlignmentType.CENTER, bold: true, sizePt: 11, afterTwips: 100 })
        );

        const infoCols = splitCols(contentWidthTwips, [58, 17, 25]);
        children.push(
          new Table({
            width: { size: contentWidthTwips, type: WidthType.DXA },
            columnWidths: infoCols,
            layout: TableLayoutType.FIXED,
            borders: TableBorders.NONE,
            rows: [
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({ width: { size: infoCols[0], type: WidthType.DXA }, children: [makePara('', { afterTwips: 0 })] }),
                  new TableCell({ width: { size: infoCols[1], type: WidthType.DXA }, children: [makePara('HARI / TANGGAL', { sizePt: 9, afterTwips: 15 })] }),
                  new TableCell({ width: { size: infoCols[2], type: WidthType.DXA }, children: [makePara(`: ${meeting.hariTanggalFormat || '......... / ......... / ................'}`, { sizePt: 9, afterTwips: 15 })] }),
                ],
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({ width: { size: infoCols[0], type: WidthType.DXA }, children: [makePara('', { afterTwips: 0 })] }),
                  new TableCell({ width: { size: infoCols[1], type: WidthType.DXA }, children: [makePara('WAKTU', { sizePt: 9, afterTwips: 30 })] }),
                  new TableCell({
                    width: { size: infoCols[2], type: WidthType.DXA },
                    children: [makePara(`: ${meeting.jamMulai ? `${meeting.jamMulai} S/D ${meeting.jamSelesai}` : '................ S/D .................'}`, { sizePt: 9, afterTwips: 30 })],
                  }),
                ],
              }),
            ],
          }),
          makePara('', { afterTwips: 30 }),
          new Table({
            width: { size: contentWidthTwips, type: WidthType.DXA },
            columnWidths: [contentWidthTwips],
            layout: TableLayoutType.FIXED,
            borders: TABLE_BLACK_BORDERS,
            rows: [
              new TableRow({
                cantSplit: true,
                height: { value: 960, rule: HeightRule.ATLEAST },
                children: [
                  new TableCell({
                    width: { size: contentWidthTwips, type: WidthType.DXA },
                    margins: CELL_PAD_NORMAL,
                    children: [
                      makePara('MATERI:', { sizePt: 9, afterTwips: 40 }),
                      makePara(meeting.materiPokok || '', { align: AlignmentType.CENTER, sizePt: 9.5, afterTwips: 0 }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          makePara('', { afterTwips: 50 })
        );

        const outerCols = splitCols(contentWidthTwips, [49, 2, 49]);
        const leftSubCols = splitCols(outerCols[0], [13, 63, 24]);
        const rightSubCols = splitCols(outerCols[2], [13, 63, 24]);

        const buildSubRow = async (
          student: Anggota | null,
          noNum: number,
          subCols: number[]
        ): Promise<TableRow> => {
          let sigImg: ResolvedImage | null = null;
          let statusLabel = '';
          if (student) {
            const st = getStudentAttendanceStatus(student, meetingCol);
            if (st.isPresent) {
              const sigSrc = st.customSig || student.signatureUrl || getStudentSignatureDataUrl(student.nama, meetingCol, sigThickness);
              const sukaBox = getStudentWordSigBox(subCols[2], 19);
              sigImg = await resolveImg(sigSrc, sukaBox.w, sukaBox.h, true);
            } else {
              statusLabel = st.label || '';
            }
          }

          return new TableRow({
            cantSplit: true,
            height: { value: 295, rule: HeightRule.ATLEAST },
            children: [
              new TableCell({
                width: { size: subCols[0], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: { top: 15, bottom: 15, left: 30, right: 30 },
                children: [makePara(student ? String(noNum) : '', { align: AlignmentType.CENTER, sizePt: 8, afterTwips: 0 })],
              }),
              new TableCell({
                width: { size: subCols[1], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: { top: 15, bottom: 15, left: 35, right: 35 },
                children: [makePara(student ? formatNamaKapital(student.nama) : '', { align: AlignmentType.CENTER, sizePt: 8, afterTwips: 0 })],
              }),
              new TableCell({
                width: { size: subCols[2], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: { top: 6, bottom: 6, left: 12, right: 12 },
                children: [
                  sigImg
                    ? makeImagePara(sigImg, AlignmentType.CENTER, 0)
                    : makePara(statusLabel, { align: AlignmentType.CENTER, sizePt: 8, afterTwips: 0 }),
                ],
              }),
            ],
          });
        };

        const leftTableRows: TableRow[] = [
          new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: ['NO', 'NAMA', 'TTD'].map((h, idx) =>
              new TableCell({
                width: { size: leftSubCols[idx], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: CELL_PAD_COMPACT,
                children: [makePara(h, { align: AlignmentType.CENTER, bold: true, sizePt: 8, afterTwips: 0 })],
              })
            ),
          }),
          ...(await Promise.all(sheet.left.map((st, idx) => buildSubRow(st, sheet.startNo + idx, leftSubCols)))),
          new TableRow({
            cantSplit: true,
            children: ['NO', 'NAMA', 'TTD'].map((h, idx) =>
              new TableCell({
                width: { size: leftSubCols[idx], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: CELL_PAD_COMPACT,
                children: [makePara(h, { align: AlignmentType.CENTER, bold: true, sizePt: 8, afterTwips: 0 })],
              })
            ),
          }),
        ];

        const rightTableRows: TableRow[] = [
          ...(await Promise.all(sheet.right.map((st, idx) => buildSubRow(st, sheet.startNo + 30 + idx, rightSubCols)))),
          ...[0, 1].map(() =>
            new TableRow({
              cantSplit: true,
              height: { value: 270, rule: HeightRule.ATLEAST },
              children: rightSubCols.map((w) =>
                new TableCell({
                  width: { size: w, type: WidthType.DXA },
                  children: [makePara('', { afterTwips: 0 })],
                })
              ),
            })
          ),
        ];

        children.push(
          new Table({
            width: { size: contentWidthTwips, type: WidthType.DXA },
            columnWidths: outerCols,
            layout: TableLayoutType.FIXED,
            borders: TableBorders.NONE,
            rows: [
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: outerCols[0], type: WidthType.DXA },
                    verticalAlign: VerticalAlignTable.TOP,
                    children: [
                      new Table({
                        width: { size: outerCols[0], type: WidthType.DXA },
                        columnWidths: leftSubCols,
                        layout: TableLayoutType.FIXED,
                        borders: TABLE_BLACK_BORDERS,
                        rows: leftTableRows,
                      }),
                      makePara('', { afterTwips: 0 }),
                    ],
                  }),
                  new TableCell({
                    width: { size: outerCols[1], type: WidthType.DXA },
                    children: [makePara('', { afterTwips: 0 })],
                  }),
                  new TableCell({
                    width: { size: outerCols[2], type: WidthType.DXA },
                    verticalAlign: VerticalAlignTable.TOP,
                    children: [
                      new Table({
                        width: { size: outerCols[2], type: WidthType.DXA },
                        columnWidths: rightSubCols,
                        layout: TableLayoutType.FIXED,
                        borders: TABLE_BLACK_BORDERS,
                        rows: rightTableRows,
                      }),
                      makePara('', { afterTwips: 0 }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          makePara('', { afterTwips: 80 }),
          buildHeadmasterAndCoachSignatureBlock(schoolTitle, false)
        );
      }
    }
  }
  // =========================================================================
  // TEMPLATE 4: STANDARD FORUM MARCHING BAND
  // =========================================================================
  else {
    const buildStandardHeader = (subTitle: string): Table => {
      const hdrCols = splitCols(contentWidthTwips, [14, 72, 14]);
      return new Table({
        width: { size: contentWidthTwips, type: WidthType.DXA },
        columnWidths: hdrCols,
        layout: TableLayoutType.FIXED,
        borders: {
          top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          bottom: { style: BorderStyle.SINGLE, size: 12, color: '000000' },
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: hdrCols[0], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: { top: 20, bottom: 80, left: 20, right: 20 },
                children: [makeImagePara(tutWuriImg, AlignmentType.CENTER, 0)],
              }),
              new TableCell({
                width: { size: hdrCols[1], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: { top: 20, bottom: 80, left: 40, right: 40 },
                children: [
                  makePara('AGENDA KEGIATAN PROGRAM LATIHAN REGULER', { align: AlignmentType.CENTER, bold: true, sizePt: 11, afterTwips: 15 }),
                  makePara(subTitle, { align: AlignmentType.CENTER, bold: true, sizePt: 10.5, afterTwips: 15 }),
                  makePara(`(${namaSekolahFormatted})`, { align: AlignmentType.CENTER, bold: true, sizePt: 10, afterTwips: 15 }),
                  makePara(`TAHUN PELAJARAN ${filterTahunAjaran}`, { align: AlignmentType.CENTER, sizePt: 9.5, afterTwips: 0 }),
                ],
              }),
              new TableCell({
                width: { size: hdrCols[2], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: { top: 20, bottom: 80, left: 20, right: 20 },
                children: [makeImagePara(marchingLogoImg, AlignmentType.CENTER, 0)],
              }),
            ],
          }),
        ],
      });
    };

    // Page 1: Agenda + Events
    children.push(
      buildStandardHeader(`EKSTRAKURIKULER ${namaEkskul}`),
      makePara('', { afterTwips: 60 }),
      makePara(`BULAN : ${filterBulan.toUpperCase()}`, { bold: true, sizePt: 9.5, afterTwips: 80 })
    );

    const stdAgendaCols = splitCols(contentWidthTwips, [17, 13, 30, 11, 17, 12]);
    const stdAgendaRows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          'HARI, TANGGAL',
          'WAKTU',
          'MATERI POKOK',
          'PENCAPAIAN %',
          'PARAF / TTD PELATIH',
          'MENGETAHUI KEPALA SEKOLAH',
        ].map((h, idx) =>
          new TableCell({
            width: { size: stdAgendaCols[idx], type: WidthType.DXA },
            verticalAlign: VerticalAlignTable.CENTER,
            margins: CELL_PAD_COMPACT,
            shading: { fill: 'F1F5F9', type: ShadingType.CLEAR, color: 'auto' },
            children: [makePara(h, { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
          })
        ),
      }),
    ];

    for (const row of padded7AgendaRows) {
      const sig1Src = row?.parafPelatihUrl || (row ? coachSignatureUrl : '');
      const sig2Src = row?.parafPelatih2Url || (isCoachCollaboration && row ? coach2SignatureUrl : '');
      const [sig1Img, sig2Img] = await Promise.all([
        resolveImg(sig1Src, 68, 32, true, coachThickness),
        resolveImg(sig2Src, 68, 32, true, coachThickness),
      ]);

      const sigChildren: Array<Paragraph | Table> = [];
      if (sig1Img && sig2Img) {
        const halfW = Math.floor((stdAgendaCols[4] - 120) / 2);
        sigChildren.push(
          new Table({
            width: { size: halfW * 2, type: WidthType.DXA },
            columnWidths: [halfW, halfW],
            layout: TableLayoutType.FIXED,
            borders: TableBorders.NONE,
            rows: [
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: halfW, type: WidthType.DXA },
                    children: [
                      makeImagePara(sig1Img, AlignmentType.CENTER, 5),
                      makePara(row?.pelatihNama || leadCoachName, { align: AlignmentType.CENTER, bold: true, sizePt: 6.5, afterTwips: 0 }),
                    ],
                  }),
                  new TableCell({
                    width: { size: halfW, type: WidthType.DXA },
                    children: [
                      makeImagePara(sig2Img, AlignmentType.CENTER, 5),
                      makePara(row?.pelatih2Nama || partnerCoachName, { align: AlignmentType.CENTER, bold: true, sizePt: 6.5, afterTwips: 0 }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          makePara('', { afterTwips: 0 })
        );
      } else if (sig1Img) {
        sigChildren.push(makeImagePara(sig1Img, AlignmentType.CENTER, 0));
      } else {
        sigChildren.push(makePara('', { afterTwips: 0 }));
      }

      stdAgendaRows.push(
        new TableRow({
          cantSplit: true,
          height: { value: 650, rule: HeightRule.ATLEAST },
          children: [
            new TableCell({
              width: { size: stdAgendaCols[0], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              children: [makePara(row?.hariTanggalFormat || row?.tanggal || '', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
            }),
            new TableCell({
              width: { size: stdAgendaCols[1], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              children: [makePara(row ? `${row.jamMulai} S/D ${row.jamSelesai}` : 'S/D', { align: AlignmentType.CENTER, sizePt: 8, afterTwips: 0 })],
            }),
            new TableCell({
              width: { size: stdAgendaCols[2], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              children: [makePara(row?.materiPokok || '', { align: AlignmentType.CENTER, sizePt: 8.5, afterTwips: 0 })],
            }),
            new TableCell({
              width: { size: stdAgendaCols[3], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              children: [makePara(row ? `${row.pencapaianPercent}%` : '', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
            }),
            new TableCell({
              width: { size: stdAgendaCols[4], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              children: sigChildren,
            }),
            new TableCell({
              width: { size: stdAgendaCols[5], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              children: [makePara('', { afterTwips: 0 })],
            }),
          ],
        })
      );
    }

    const evtCols = splitCols(contentWidthTwips, [24, 76]);
    const evtRows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: ['HARI TANGGAL', 'NAMA EVENT / KEGIATAN & LOKASI'].map((h, idx) =>
          new TableCell({
            width: { size: evtCols[idx], type: WidthType.DXA },
            verticalAlign: VerticalAlignTable.CENTER,
            margins: CELL_PAD_COMPACT,
            shading: { fill: 'F1F5F9', type: ShadingType.CLEAR, color: 'auto' },
            children: [makePara(h, { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
          })
        ),
      }),
      ...(schoolEvents.length === 0
        ? [0, 1].map(() =>
            new TableRow({
              cantSplit: true,
              height: { value: 400, rule: HeightRule.ATLEAST },
              children: evtCols.map((w) =>
                new TableCell({ width: { size: w, type: WidthType.DXA }, children: [makePara('', { afterTwips: 0 })] })
              ),
            })
          )
        : schoolEvents.map((evt) =>
            new TableRow({
              cantSplit: true,
              height: { value: 420, rule: HeightRule.ATLEAST },
              children: [
                new TableCell({
                  width: { size: evtCols[0], type: WidthType.DXA },
                  verticalAlign: VerticalAlignTable.CENTER,
                  margins: CELL_PAD_COMPACT,
                  children: [makePara(evt.tanggal || '', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
                }),
                new TableCell({
                  width: { size: evtCols[1], type: WidthType.DXA },
                  verticalAlign: VerticalAlignTable.CENTER,
                  margins: CELL_PAD_COMPACT,
                  children: [
                    makePara(evt.namaEvent || '', { bold: true, sizePt: 8.5, afterTwips: evt.lokasi ? 10 : 0 }),
                    ...(evt.lokasi ? [makePara(`Lokasi: ${evt.lokasi}`, { sizePt: 8, color: '475569', afterTwips: 0 })] : []),
                  ],
                }),
              ],
            })
          )),
    ];

    children.push(
      new Table({
        width: { size: contentWidthTwips, type: WidthType.DXA },
        columnWidths: stdAgendaCols,
        layout: TableLayoutType.FIXED,
        borders: TABLE_BLACK_BORDERS,
        rows: stdAgendaRows,
      }),
      makePara('AGENDA EVENT & KEGIATAN UNGGULAN SEKOLAH:', { bold: true, sizePt: 9.5, beforeTwips: 140, afterTwips: 60 }),
      new Table({
        width: { size: contentWidthTwips, type: WidthType.DXA },
        columnWidths: evtCols,
        layout: TableLayoutType.FIXED,
        borders: TABLE_BLACK_BORDERS,
        rows: evtRows,
      }),
      makePara('', { afterTwips: 140 }),
      buildHeadmasterAndCoachSignatureBlock(namaSekolahFormatted, true)
    );

    // Pages 2+: Presensi Anggota
    const stdStudentCols = splitCols(contentWidthTwips, [6, 26, 9, 19, 8, 8, 8, 8, 8]);
    const stdSigBox = getStudentWordSigBox(stdStudentCols[4], 20);
    for (const page of anggotaPages) {
      children.push(
        makePageBreakPara(),
        buildStandardHeader(`EKSTRAKURIKULER ${namaEkskul} — PRESENSI ANGGOTA`),
        makePara('', { afterTwips: 60 }),
        makePara(`BULAN : ${filterBulan.toUpperCase()}`, { bold: true, sizePt: 9.5, afterTwips: 80 })
      );

      const stdStudentRows: TableRow[] = [
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: ['NO', 'NAMA ANGGOTA', 'KELAS', 'DIVISI', '1', '2', '3', '4', '5'].map((h, idx) =>
            new TableCell({
              width: { size: stdStudentCols[idx], type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: CELL_PAD_COMPACT,
              shading: { fill: 'F1F5F9', type: ShadingType.CLEAR, color: 'auto' },
              children: [makePara(h, { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
            })
          ),
        }),
      ];

      for (let idx = 0; idx < page.members.length; idx++) {
        const student = page.members[idx];
        const no = page.startNo + idx;
        const sigResolved = await Promise.all(
          [1, 2, 3, 4, 5].map(async (col) => {
            if (!student) return { img: null as ResolvedImage | null, label: '' };
            const st = getStudentAttendanceStatus(student, col);
            if (!st.isPresent) return { img: null as ResolvedImage | null, label: st.label || '' };
            const sigSrc = st.customSig || student.signatureUrl || getStudentSignatureDataUrl(student.nama, col, sigThickness);
            const img = await resolveImg(sigSrc, stdSigBox.w, stdSigBox.h, true);
            return { img, label: '' };
          })
        );

        stdStudentRows.push(
          new TableRow({
            cantSplit: true,
            height: { value: 320, rule: HeightRule.ATLEAST },
            children: [
              new TableCell({
                width: { size: stdStudentCols[0], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: CELL_PAD_COMPACT,
                children: [makePara(student ? String(no) : '', { align: AlignmentType.CENTER, bold: true, sizePt: 8.5, afterTwips: 0 })],
              }),
              new TableCell({
                width: { size: stdStudentCols[1], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: CELL_PAD_COMPACT,
                children: [makePara(student ? formatNamaKapital(student.nama) : '', { align: AlignmentType.CENTER, sizePt: 8.5, afterTwips: 0 })],
              }),
              new TableCell({
                width: { size: stdStudentCols[2], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: CELL_PAD_COMPACT,
                children: [makePara(student?.kelas ? formatKelasAngka(student.kelas) : '', { align: AlignmentType.CENTER, sizePt: 8.5, afterTwips: 0 })],
              }),
              new TableCell({
                width: { size: stdStudentCols[3], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.CENTER,
                margins: CELL_PAD_COMPACT,
                children: [makePara(student?.divisiNama || '', { align: AlignmentType.LEFT, sizePt: 8, afterTwips: 0 })],
              }),
              ...sigResolved.map((cell, cIdx) =>
                new TableCell({
                  width: { size: stdStudentCols[4 + cIdx], type: WidthType.DXA },
                  verticalAlign: VerticalAlignTable.CENTER,
                  margins: { top: 8, bottom: 8, left: 12, right: 12 },
                  children: [
                    cell.img
                      ? makeImagePara(cell.img, AlignmentType.CENTER, 0)
                      : makePara(cell.label, { align: AlignmentType.CENTER, bold: true, sizePt: 8, afterTwips: 0 }),
                  ],
                })
              ),
            ],
          })
        );
      }

      children.push(
        new Table({
          width: { size: contentWidthTwips, type: WidthType.DXA },
          columnWidths: stdStudentCols,
          layout: TableLayoutType.FIXED,
          borders: TABLE_BLACK_BORDERS,
          rows: stdStudentRows,
        }),
        makePara('', { afterTwips: 100 }),
        buildHeadmasterAndCoachSignatureBlock(namaSekolahFormatted, true)
      );
    }
  }

  // =========================================================================
  // LAMPIRAN FOTO DOKUMENTASI KEGIATAN & EVENT (Clean 2-Column A4 Grid)
  // =========================================================================
  if (activeEventPhotos.length > 0 || documentationItems.length > 0) {
    children.push(
      makePageBreakPara(),
      makePara('LAMPIRAN FOTO DOKUMENTASI KEGIATAN & EVENT', { align: AlignmentType.CENTER, bold: true, sizePt: 11.5, afterTwips: 15 }),
      makePara(namaSekolahFormatted, { align: AlignmentType.CENTER, bold: true, sizePt: 11, afterTwips: 15 }),
      makePara(`BULAN ${filterBulan.toUpperCase()} — TAHUN PELAJARAN ${filterTahunAjaran}`, { align: AlignmentType.CENTER, bold: true, sizePt: 10.5, afterTwips: 140 })
    );

    const gridCols = splitCols(contentWidthTwips, [49, 2, 49]);
    const photoMaxW = isLandscape ? 320 : 230;
    const photoMaxH = 165;

    const buildPhotoGrid = async <T,>(
      items: T[],
      renderCard: (item: T, index: number) => Promise<Array<Paragraph | Table>>
    ): Promise<Table> => {
      const rows: TableRow[] = [];
      for (let i = 0; i < items.length; i += 2) {
        const leftContent = await renderCard(items[i], i);
        const rightContent = items[i + 1] ? await renderCard(items[i + 1], i + 1) : [makePara('', { afterTwips: 0 })];
        const hasRight = Boolean(items[i + 1]);

        rows.push(
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: gridCols[0], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.TOP,
                margins: CELL_PAD_NORMAL,
                borders: { top: BLACK_BORDER, bottom: BLACK_BORDER, left: BLACK_BORDER, right: BLACK_BORDER },
                shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
                children: leftContent,
              }),
              new TableCell({
                width: { size: gridCols[1], type: WidthType.DXA },
                borders: {
                  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                },
                children: [makePara('', { afterTwips: 0 })],
              }),
              new TableCell({
                width: { size: gridCols[2], type: WidthType.DXA },
                verticalAlign: VerticalAlignTable.TOP,
                margins: CELL_PAD_NORMAL,
                borders: hasRight
                  ? { top: BLACK_BORDER, bottom: BLACK_BORDER, left: BLACK_BORDER, right: BLACK_BORDER }
                  : {
                      top: LIGHT_BORDER,
                      bottom: LIGHT_BORDER,
                      left: LIGHT_BORDER,
                      right: LIGHT_BORDER,
                    },
                shading: hasRight ? { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' } : undefined,
                children: rightContent,
              }),
            ],
          })
        );
      }

      return new Table({
        width: { size: contentWidthTwips, type: WidthType.DXA },
        columnWidths: gridCols,
        layout: TableLayoutType.FIXED,
        borders: TableBorders.NONE,
        rows,
      });
    };

    if (activeEventPhotos.length > 0) {
      children.push(
        makePara('A. DOKUMENTASI FOTO LAPORAN EVENT & KEGIATAN UNGGULAN', {
          bold: true,
          sizePt: 10,
          beforeTwips: 40,
          afterTwips: 80,
        }),
        await buildPhotoGrid(activeEventPhotos, async (evt, idx) => {
          const img = await resolveImg(evt.fotoUrl, photoMaxW, photoMaxH);
          return [
            makePara(`${idx + 1}. ${evt.namaEvent || 'Event'}`, { bold: true, sizePt: 9.5, afterTwips: 20 }),
            makePara(`Tanggal: ${evt.tanggal || '-'}${evt.lokasi ? ` | Lokasi: ${evt.lokasi}` : ''}`, { sizePt: 8.5, color: '475569', afterTwips: 50 }),
            makeImagePara(img, AlignmentType.CENTER, 50),
            ...(evt.prestasi ? [makePara(`Prestasi: ${evt.prestasi}`, { bold: true, sizePt: 8.5, color: 'B45309', afterTwips: 20 })] : []),
            ...(evt.keterangan ? [makePara(evt.keterangan, { italics: true, sizePt: 8.5, color: '334155', afterTwips: 0 })] : []),
          ];
        }),
        makePara('', { afterTwips: 100 })
      );
    }

    if (documentationItems.length > 0) {
      children.push(
        makePara('B. DOKUMENTASI FOTO KEGIATAN LATIHAN REGULER', {
          bold: true,
          sizePt: 10,
          beforeTwips: 40,
          afterTwips: 80,
        }),
        await buildPhotoGrid(documentationItems, async (item, idx) => {
          const img = await resolveImg(item.fotoDokumentasiUrl, photoMaxW, photoMaxH);
          return [
            makePara(`${idx + 1}. ${item.hariTanggalFormat || item.tanggal}`, { bold: true, sizePt: 9.5, afterTwips: 15 }),
            makePara(`Waktu: ${item.jamMulai} - ${item.jamSelesai} | Pencapaian: ${item.pencapaianPercent}%`, { sizePt: 8.5, color: '1D4ED8', afterTwips: 20 }),
            makePara(`Materi: ${item.materiPokok || '-'}`, { bold: true, sizePt: 9, afterTwips: 50 }),
            makeImagePara(img, AlignmentType.CENTER, 40),
            ...(item.catatan ? [makePara(`Catatan: "${item.catatan}"`, { italics: true, sizePt: 8, color: '475569', afterTwips: 0 })] : []),
          ];
        })
      );
    }
  }

  const doc = new Document({
    creator: 'Sistem Presensi & Laporan Ekstrakurikuler',
    title: `Laporan Ekstrakurikuler - ${namaSekolahFormatted}`,
    description: `Laporan Kegiatan Ekstrakurikuler ${filterBulan} ${filterTahunAjaran}`,
    styles: {
      default: {
        document: {
          run: {
            font: FONT_FAMILY,
            size: 20, // 10pt
            color: '000000',
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
              orientation: isLandscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
            },
            margin: {
              top: convertMillimetersToTwip(marginMm),
              right: convertMillimetersToTwip(marginMm),
              bottom: convertMillimetersToTwip(marginMm),
              left: convertMillimetersToTwip(marginMm),
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const cleanSchoolName = namaSekolahFormatted.replace(/[^a-zA-Z0-9]/g, '_');
  const fileName = `Laporan-Ekstrakurikuler-${cleanSchoolName}-${filterBulan}-${filterTahunAjaran.replace('/', '-')}.docx`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
