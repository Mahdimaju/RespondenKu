import { deflateRawSync } from "node:zlib";
import type { QuestionType } from "./domain";

export interface ExportQuestionColumn {
  id: string;
  orderIndex: number;
  type: QuestionType;
  text: string;
  isReverseCoded: boolean;
}

export interface ExportResponseRow {
  responseCode: string;
  submittedAt: string;
  durationSeconds: number;
  birthYear: number | null;
  gender: string | null;
  province: string | null;
  city: string | null;
  occupation: string | null;
  monthlySpend: string | null;
  answers: Record<string, unknown>;
}

export interface TabularDataset {
  headers: string[];
  rows: (string | number)[][];
}

export function buildExportDataset(
  mode: "NATIVE" | "GOOGLE_FORM",
  questions: ExportQuestionColumn[],
  responses: ExportResponseRow[],
  referenceYear = new Date().getFullYear()
): TabularDataset {
  const baseHeaders = [
    "resp_anon_id",
    "submitted_at",
    "duration_sec",
    "age",
    "gender",
    "province",
    "city",
    "occupation",
    "monthly_spend",
  ];

  const questionHeaders: string[] = [];
  if (mode === "NATIVE") {
    questions.forEach((q, i) => {
      const code = `Q${i + 1}`;
      questionHeaders.push(code);
      if (q.isReverseCoded && (q.type === "LIKERT_5" || q.type === "LIKERT_7")) {
        questionHeaders.push(`${code}_REV`);
      }
    });
  } else {
    questionHeaders.push("completion_verified");
  }

  const headers = [...baseHeaders, ...questionHeaders];
  const rows: (string | number)[][] = responses.map((r, index) => {
    const age = r.birthYear ? referenceYear - r.birthYear : "";
    const row: (string | number)[] = [
      `R${String(index + 1).padStart(3, "0")}`,
      r.submittedAt,
      r.durationSeconds,
      age,
      r.gender || "",
      r.province || "",
      r.city || "",
      r.occupation || "",
      r.monthlySpend || "",
    ];

    if (mode === "NATIVE") {
      for (const q of questions) {
        const raw = r.answers[q.id];
        if (q.type === "LIKERT_5" || q.type === "LIKERT_7") {
          const num = Number(raw);
          const validNum = Number.isFinite(num) ? num : "";
          row.push(validNum);
          if (q.isReverseCoded) {
            const maxScale = q.type === "LIKERT_7" ? 7 : 5;
            row.push(typeof validNum === "number" ? maxScale + 1 - validNum : "");
          }
        } else if (Array.isArray(raw)) {
          row.push(raw.join("; "));
        } else if (raw == null) {
          row.push("");
        } else {
          row.push(String(raw));
        }
      }
    } else {
      row.push(1);
    }

    return row;
  });

  return { headers, rows };
}

function escapeCsvCell(val: string | number): string {
  if (typeof val === "number") return String(val);
  if (/[",\r\n]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function toCsvBuffer(dataset: TabularDataset): Buffer {
  const lines: string[] = [];
  lines.push(dataset.headers.map(escapeCsvCell).join(","));
  for (const row of dataset.rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  // UTF-8 BOM helps Microsoft Excel on Windows detect UTF-8 columns immediately.
  return Buffer.from("\uFEFF" + lines.join("\r\n"), "utf8");
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colIndexToLetter(index: number): string {
  let n = index + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function buildSheetXml(allRows: (string | number)[][]): string {
  const rowXml = allRows
    .map((cells, rIdx) => {
      const rowNum = rIdx + 1;
      const cellsXml = cells
        .map((cell, cIdx) => {
          const ref = `${colIndexToLetter(cIdx)}${rowNum}`;
          if (typeof cell === "number" && Number.isFinite(cell)) {
            return `<c r="${ref}"><v>${cell}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(String(cell ?? ""))}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowNum}">${cellsXml}</row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowXml}</sheetData>
</worksheet>`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZip(entries: { name: string; content: Buffer }[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const uncompressed = entry.content;
    const compressed = deflateRawSync(uncompressed);
    const checksum = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    const localRecord = Buffer.concat([localHeader, nameBuf, compressed]);
    localParts.push(localRecord);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(Buffer.concat([centralHeader, nameBuf]));
    offset += localRecord.length;
  }

  const centralBuffer = Buffer.concat(centralParts);
  const endHeader = Buffer.alloc(22);
  endHeader.writeUInt32LE(0x06054b50, 0);
  endHeader.writeUInt16LE(0, 4);
  endHeader.writeUInt16LE(0, 6);
  endHeader.writeUInt16LE(entries.length, 8);
  endHeader.writeUInt16LE(entries.length, 10);
  endHeader.writeUInt32LE(centralBuffer.length, 12);
  endHeader.writeUInt32LE(offset, 16);
  endHeader.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuffer, endHeader]);
}

export function toXlsxBuffer(
  dataset: TabularDataset,
  codebookQuestions: ExportQuestionColumn[]
): Buffer {
  const dataSheetXml = buildSheetXml([dataset.headers, ...dataset.rows]);
  const codebookRows: (string | number)[][] = [
    ["Kode Kolom", "Tipe", "Reverse Coded", "Bunyi Pernyataan"],
    ...codebookQuestions.map((q, idx) => [
      `Q${idx + 1}`,
      q.type,
      q.isReverseCoded ? "Ya (kolom _REV sudah dibalik)" : "Tidak",
      q.text,
    ]),
  ];
  const codebookSheetXml = buildSheetXml(codebookRows);

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Data_Valid_SPSS" sheetId="1" r:id="rId1"/>
    <sheet name="Kamus_Pertanyaan" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
</Relationships>`;

  return createZip([
    { name: "[Content_Types].xml", content: Buffer.from(contentTypesXml, "utf8") },
    { name: "_rels/.rels", content: Buffer.from(rootRelsXml, "utf8") },
    { name: "xl/workbook.xml", content: Buffer.from(workbookXml, "utf8") },
    { name: "xl/_rels/workbook.xml.rels", content: Buffer.from(workbookRelsXml, "utf8") },
    { name: "xl/worksheets/sheet1.xml", content: Buffer.from(dataSheetXml, "utf8") },
    { name: "xl/worksheets/sheet2.xml", content: Buffer.from(codebookSheetXml, "utf8") },
  ]);
}
