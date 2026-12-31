#!/usr/bin/env node
/* eslint-disable no-undef */
const fs = require('fs');
const path = require('path');

const { WEBSITE_LOCALES } = require('../components/website/localeRoutes');
const {
  PROGRAM_PDF_SIZES,
  PROGRAM_PDF_SLUGS,
  PROGRAM_SLUGS_BY_TEMPLATE_TITLE,
  programPdfFile,
  programPdfPrefix,
} = require('../components/website/programRoutes');

const ROOT = path.join(__dirname, '..');
const DATA_DIRECTORY = path.join(ROOT, 'data');
const LOCALES_DIRECTORY = path.join(ROOT, 'lang', 'locales');
const OUTPUT_DIRECTORY = path.join(ROOT, 'public', 'downloads', 'programs');
const FONT_BODY = path.join(ROOT, 'assets', 'fonts', 'manrope', 'Manrope-SemiBold.ttf');
const FONT_HEADING = path.join(ROOT, 'assets', 'fonts', 'manrope', 'Manrope-ExtraBold.ttf');

const PAGE_SIZES = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
};

const MARGIN = 40;
const WEIGHT_COLUMNS = 4;
const WEIGHT_WIDTH = 50;
const SETS_WIDTH = 80;
const REST_WIDTH = 56;
const MIN_ROW_HEIGHT = 44;
const FOOTER_BRAND_WIDTH = 72;
const INK = '#1a1a1a';
const MUTED = '#666666';
const RULE = '#999999';
const RULE_LIGHT = '#cccccc';

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

function dataFileFor(prefix, language) {
  const wanted = `${prefix}${language.replace('-', '')}.json`.toLowerCase();
  const found = fs.readdirSync(DATA_DIRECTORY).find((name) => name.toLowerCase() === wanted);
  if (!found) {
    throw new Error(`Missing data file for ${prefix} in ${language}`);
  }

  return path.join(DATA_DIRECTORY, found);
}

function exerciseNames(language) {
  const names = new Map(
    readJson(dataFileFor('exercises', 'en-US')).map((entry) => [entry.exerciseSlug, entry.name])
  );
  for (const entry of readJson(dataFileFor('exercises', language))) {
    names.set(entry.exerciseSlug, entry.name);
  }

  return names;
}

function loadProgramSheet(slug, language) {
  const definitions = readJson(path.join(DATA_DIRECTORY, 'workoutTemplatesData.json'));
  const title = Object.keys(PROGRAM_SLUGS_BY_TEMPLATE_TITLE).find(
    (key) => PROGRAM_SLUGS_BY_TEMPLATE_TITLE[key] === slug
  );
  const index = definitions.findIndex((definition) => definition.__title === title);
  if (index < 0) {
    throw new Error(`No program definition for ${slug}`);
  }

  const copy = readJson(dataFileFor('workoutTemplates', language))[index];
  const names = exerciseNames(language);
  const exercises = Array.isArray(definitions[index].exercises) ? definitions[index].exercises : [];
  const dayNumbers = [...new Set(exercises.map((exercise) => exercise.day ?? 1))].sort(
    (a, b) => a - b
  );

  return {
    slug,
    title: copy.title,
    days: dayNumbers.map((dayNumber, dayIndex) => ({
      position: dayIndex + 1,
      name: copy.dayNames?.[String(dayNumber)] ?? null,
      exercises: exercises
        .filter((exercise) => (exercise.day ?? 1) === dayNumber)
        .map((exercise) => ({
          name: names.get(exercise.exerciseSlug ?? '') ?? exercise.exerciseSlug ?? '',
          sets: exercise.sets ?? 3,
          reps: exercise.reps ?? 10,
          ...(exercise.minReps === undefined ? {} : { minReps: exercise.minReps }),
          ...(exercise.restTimeAfter === undefined ? {} : { restSeconds: exercise.restTimeAfter }),
          ...(exercise.notes ? { notes: exercise.notes } : {}),
          ...(exercise.supersetGroup ? { supersetGroup: exercise.supersetGroup } : {}),
        })),
    })),
  };
}

function programPdfCopy(language) {
  return readJson(path.join(LOCALES_DIRECTORY, language.toLowerCase(), 'websitePrograms.json'))
    .websitePrograms.detail;
}

const interpolate = (template, values) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key) => String(values[key]));

function drawProgramPdf(sheet, copy, language, size) {
  let PDFDocument;
  try {
    PDFDocument = require('pdfkit');
  } catch {
    throw new Error('pdfkit is not installed. Run `npm install` (it is an optional dependency).');
  }

  const { width, height } = PAGE_SIZES[size];
  const number = new Intl.NumberFormat(language);
  const doc = new PDFDocument({
    size: [width, height],
    margin: MARGIN,
    autoFirstPage: false,
    info: {
      Title: sheet.title,
      Author: 'Musclog',
      CreationDate: new Date('2026-01-01T00:00:00Z'),
    },
  });
  doc.registerFont('Body', FONT_BODY);
  doc.registerFont('Heading', FONT_HEADING);

  const chunks = [];
  doc.on('data', (chunk) => chunks.push(chunk));
  const done = new Promise((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  const usable = width - MARGIN * 2;
  const hasRest = sheet.days.some((day) =>
    day.exercises.some((exercise) => exercise.restSeconds !== undefined)
  );
  const restWidth = hasRest ? REST_WIDTH : 0;
  const exerciseWidth = usable - SETS_WIDTH - restWidth - WEIGHT_WIDTH * WEIGHT_COLUMNS;
  const disclaimerWidth = usable - FOOTER_BRAND_WIDTH - 12;
  const disclaimer = copy.how[copy.how.length - 1];

  doc.font('Body').fontSize(7.5);
  const footerHeight = doc.heightOfString(disclaimer, { width: disclaimerWidth }) + 14;
  const bottomLimit = height - MARGIN - footerHeight - 8;

  const repsLabel = (exercise) =>
    exercise.minReps === undefined
      ? number.format(exercise.reps)
      : `${number.format(exercise.minReps)}–${number.format(exercise.reps)}`;

  const cellHeight = (text, cellWidth, fontSize) => {
    doc.font('Body').fontSize(fontSize);
    return doc.heightOfString(text, { width: cellWidth });
  };

  const drawFooter = () => {
    const top = height - MARGIN - footerHeight;
    doc
      .moveTo(MARGIN, top)
      .lineTo(width - MARGIN, top)
      .lineWidth(0.5)
      .stroke(RULE_LIGHT);
    doc.font('Body').fontSize(7.5).fillColor(MUTED);
    doc.text(disclaimer, MARGIN, top + 6, { width: disclaimerWidth });
    doc.text('musclog.app', width - MARGIN - FOOTER_BRAND_WIDTH, top + 6, {
      width: FOOTER_BRAND_WIDTH,
      align: 'right',
    });
  };

  const drawHeader = (title, y) => {
    doc.font('Body').fontSize(9).fillColor(MUTED).text(sheet.title, MARGIN, y, { width: usable });
    doc
      .font('Heading')
      .fontSize(22)
      .fillColor(INK)
      .text(title, MARGIN, y + 16, { width: usable });
    const tableTop = y + 16 + doc.heightOfString(title, { width: usable }) + 12;
    const headings = [
      { text: copy.exercise, x: MARGIN, w: exerciseWidth },
      { text: copy.setsReps, x: MARGIN + exerciseWidth, w: SETS_WIDTH },
      ...(hasRest
        ? [{ text: copy.rest, x: MARGIN + exerciseWidth + SETS_WIDTH, w: REST_WIDTH }]
        : []),
      ...Array.from({ length: WEIGHT_COLUMNS }, (_, column) => ({
        text: `${copy.pdfWeight}\n${number.format(column + 1)}`,
        x: MARGIN + exerciseWidth + SETS_WIDTH + restWidth + WEIGHT_WIDTH * column,
        w: WEIGHT_WIDTH,
        center: true,
      })),
    ];
    const headerHeight = Math.max(...headings.map((cell) => cellHeight(cell.text, cell.w - 4, 8)));
    for (const cell of headings) {
      doc
        .font('Body')
        .fontSize(8)
        .fillColor(MUTED)
        .text(cell.text, cell.x + 2, tableTop, {
          width: cell.w - 4,
          align: cell.center ? 'center' : 'left',
        });
    }

    const ruleY = tableTop + headerHeight + 6;
    doc
      .moveTo(MARGIN, ruleY)
      .lineTo(width - MARGIN, ruleY)
      .lineWidth(0.8)
      .stroke(RULE);

    return ruleY;
  };

  const measureRow = (exercise) => {
    const label = exercise.supersetGroup
      ? `${exercise.name} · ${interpolate(copy.supersetGroup, { group: exercise.supersetGroup })}`
      : exercise.name;
    const nameHeight = cellHeight(label, exerciseWidth - 6, 11);
    const notesHeight = exercise.notes ? cellHeight(exercise.notes, exerciseWidth - 6, 8) + 2 : 0;

    return {
      label,
      nameHeight,
      rowHeight: Math.max(MIN_ROW_HEIGHT, nameHeight + notesHeight + 16),
    };
  };

  const drawRow = (exercise, { label, nameHeight, rowHeight }, y) => {
    doc
      .font('Body')
      .fontSize(11)
      .fillColor(INK)
      .text(label, MARGIN, y + 8, { width: exerciseWidth - 6 });
    if (exercise.notes) {
      doc
        .font('Body')
        .fontSize(8)
        .fillColor(MUTED)
        .text(exercise.notes, MARGIN, y + 8 + nameHeight + 2, { width: exerciseWidth - 6 });
    }

    doc
      .font('Body')
      .fontSize(11)
      .fillColor(INK)
      .text(
        `${number.format(exercise.sets)} × ${repsLabel(exercise)}`,
        MARGIN + exerciseWidth,
        y + 8,
        {
          width: SETS_WIDTH - 4,
        }
      );
    if (exercise.restSeconds !== undefined) {
      doc
        .font('Body')
        .fontSize(10)
        .fillColor(MUTED)
        .text(
          interpolate(copy.restSeconds, { seconds: number.format(exercise.restSeconds) }),
          MARGIN + exerciseWidth + SETS_WIDTH,
          y + 9,
          { width: REST_WIDTH - 4 }
        );
    }

    for (let column = 0; column < WEIGHT_COLUMNS; column += 1) {
      doc
        .rect(
          MARGIN + exerciseWidth + SETS_WIDTH + restWidth + WEIGHT_WIDTH * column + 4,
          y + 5,
          WEIGHT_WIDTH - 8,
          rowHeight - 10
        )
        .lineWidth(0.6)
        .stroke(RULE);
    }

    doc
      .moveTo(MARGIN, y + rowHeight)
      .lineTo(width - MARGIN, y + rowHeight)
      .lineWidth(0.4)
      .stroke(RULE_LIGHT);

    return rowHeight;
  };

  for (const day of sheet.days) {
    const title = day.name ?? interpolate(copy.dayLabel, { n: number.format(day.position) });
    let y = null;

    for (const exercise of day.exercises) {
      const measured = measureRow(exercise);
      if (y === null || y + measured.rowHeight > bottomLimit) {
        doc.addPage();
        doc.page.margins.bottom = 0;
        drawFooter();
        y = drawHeader(title, MARGIN);
      }

      y += drawRow(exercise, measured, y);
    }
  }

  doc.end();

  return done;
}

function buildProgramPdf(slug, language, size) {
  return drawProgramPdf(loadProgramSheet(slug, language), programPdfCopy(language), language, size);
}

async function writeProgramPdfs(outputDirectory = OUTPUT_DIRECTORY) {
  fs.mkdirSync(outputDirectory, { recursive: true });
  const written = [];

  for (const slug of PROGRAM_PDF_SLUGS) {
    for (const locale of WEBSITE_LOCALES) {
      if (programPdfPrefix(locale.prefix) !== locale.prefix) {
        continue;
      }

      for (const size of PROGRAM_PDF_SIZES) {
        const file = programPdfFile(slug, locale.prefix, size);
        fs.writeFileSync(
          path.join(outputDirectory, file),
          await buildProgramPdf(slug, locale.language, size)
        );
        written.push(file);
      }
    }
  }

  for (const name of fs.readdirSync(outputDirectory)) {
    if (/^musclog-.*\.pdf$/.test(name) && !written.includes(name)) {
      fs.rmSync(path.join(outputDirectory, name));
    }
  }

  return written;
}

if (require.main === module) {
  writeProgramPdfs()
    .then((files) => console.log(`[generate-program-pdfs] wrote ${files.length} files`))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { buildProgramPdf, loadProgramSheet, programPdfCopy, writeProgramPdfs };
