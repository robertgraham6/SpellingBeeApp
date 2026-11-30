// Utility for exporting practice results and child progress to Excel and CSV

/**
 * Format a word list with history and ratings into a standardized dataset
 */
export function buildExportRows(wordList, history = {}, ratings = {}, filterMode = 'all') {
  let list = wordList;
  if (filterMode === 'tested') {
    list = wordList.filter(w => history[w.wordId] === 'correct' || history[w.wordId] === 'incorrect');
  } else if (filterMode === 'correct') {
    list = wordList.filter(w => history[w.wordId] === 'correct');
  } else if (filterMode === 'incorrect') {
    list = wordList.filter(w => history[w.wordId] === 'incorrect');
  }

  return list.map(w => ({
    id:             w.id                    || '',
    word:           w.word                  || '',
    normalizedWord: w.normalizedWord        || '',
    normalizedPron: w.normalizedPronunciation || '',
    bundle:         w.bundle                || '',
    status:         history[w.wordId]       || 'untested',
    rating:         ratings[w.wordId]       ? `${ratings[w.wordId]}` : '',
    definition:     w.definition            || '',
    partOfSpeech:   w.partOfSpeech          || '',
    pronunciation:  w.pronunciation         || '',
    origin:         w.origin                || '',
    sentence:           w.sentence              || '',
    allowableSpellings: w.allowableSpellings    || '',
    homonym:            w.homonym               || '',
  }));
}

/**
 * Export results to an Excel (.xlsx) file
 */
export async function exportToExcel(wordList, history, ratings, childName = 'Child', options = {}) {
  const { filterMode = 'all', filenamePrefix = 'progress' } = options;
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Spelling Bee Trainer';
  wb.created = new Date();

  const ws = wb.addWorksheet('Practice Results');

  const columns = [
    { header: 'Word ID',                  key: 'id',             width: 10 },
    { header: 'Word',                     key: 'word',           width: 22 },
    { header: 'normalized_word',          key: 'normalizedWord', width: 22 },
    { header: 'normalized_pronunciation', key: 'normalizedPron', width: 26 },
    { header: 'Bee',                      key: 'bundle',         width: 14 },
    { header: 'status',                   key: 'status',         width: 14 },
    { header: 'rating',                   key: 'rating',         width: 10 },
    { header: 'Definition',               key: 'definition',     width: 40 },
    { header: 'Part of Speech',           key: 'partOfSpeech',   width: 16 },
    { header: 'Pronunciation',            key: 'pronunciation',  width: 20 },
    { header: 'Origin',                   key: 'origin',         width: 28 },
    { header: 'Sentence',                 key: 'sentence',           width: 48 },
    { header: 'Allowable Spellings',      key: 'allowableSpellings', width: 24 },
    { header: 'Homonym',                  key: 'homonym',            width: 12 },
  ];
  ws.columns = columns;

  // Header styling
  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4F46E5' } // indigo/primary
  };
  headerRow.height = 24;

  const rows = buildExportRows(wordList, history, ratings, filterMode);

  rows.forEach((row, idx) => {
    const excelRow = ws.addRow(row);
    // Subtle alternate row background or status color
    if (row.status === 'correct') {
      excelRow.getCell('status').fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE6F4EA' } // light green
      };
      excelRow.getCell('status').font = { color: { argb: 'FF137333' }, bold: true };
    } else if (row.status === 'incorrect') {
      excelRow.getCell('status').fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFCE8E6' } // light red
      };
      excelRow.getCell('status').font = { color: { argb: 'FFC5221F' }, bold: true };
    }
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = (childName || 'Results').replace(/[^a-zA-Z0-9_-]/g, '_');
  link.href = url;
  link.download = `${filenamePrefix}_${safeName}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Export results to a CSV (.csv) file
 */
export function exportToCSV(wordList, history, ratings, childName = 'Child', options = {}) {
  const { filterMode = 'all', filenamePrefix = 'progress' } = options;
  const rows = buildExportRows(wordList, history, ratings, filterMode);

  const headers = [
    'Word ID',
    'Word',
    'normalized_word',
    'normalized_pronunciation',
    'Bee',
    'status',
    'rating',
    'Definition',
    'Part of Speech',
    'Pronunciation',
    'Origin',
    'Sentence',
    'Allowable Spellings',
    'Homonym',
  ];

  const escapeCSV = (val) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const csvLines = [
    headers.map(escapeCSV).join(','),
    ...rows.map(r => [
      escapeCSV(r.id),
      escapeCSV(r.word),
      escapeCSV(r.normalizedWord),
      escapeCSV(r.normalizedPron),
      escapeCSV(r.bundle),
      escapeCSV(r.status),
      escapeCSV(r.rating),
      escapeCSV(r.definition),
      escapeCSV(r.partOfSpeech),
      escapeCSV(r.pronunciation),
      escapeCSV(r.origin),
      escapeCSV(r.sentence),
      escapeCSV(r.allowableSpellings),
      escapeCSV(r.homonym),
    ].join(','))
  ];

  const csvContent = '\uFEFF' + csvLines.join('\r\n'); // UTF-8 BOM
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = (childName || 'Results').replace(/[^a-zA-Z0-9_-]/g, '_');
  link.href = url;
  link.download = `${filenamePrefix}_${safeName}_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
