const PROGRAM_SLUGS_BY_TEMPLATE_TITLE = {
  'Push Pull Legs (PPL)': 'push-pull-legs',
  'Upper/Lower 4-Day Split': 'upper-lower-4-day',
  'Full Body (3-Day)': 'full-body-3-day',
  'PHUL (Power Hypertrophy Upper Lower)': 'phul',
  '5-Day Hypertrophy Split': '5-day-hypertrophy-split',
  'Arnold Split (6-Day)': 'arnold-split',
  'Bro Split (5-Day)': 'bro-split',
  '2-Day Full Body (A/B)': '2-day-full-body',
  '3-Day Strength Builder': '3-day-strength-builder',
  'Classic 3-Day (Chest/Tri, Back/Bi, Legs/Shoulders)': 'classic-3-day-split',
  'Brolic Workout': 'brolic-workout',
  'Cable Superset Workout': 'cable-superset-workout',
  'Short Full Body — Gym': 'short-full-body-gym',
  'Short Full Body — Home': 'short-full-body-home',
  'Short Full Body — No Equipment': 'short-full-body-no-equipment',
};

const PROGRAM_GUIDE_POSTS = {
  'push-pull-legs': '2026/11/push-pull-legs-a-free-program-you-can-open-in-your-app',
  'upper-lower-4-day': '2026/11/upper-lower-4-day-split-for-people-with-jobs',
};

const PROGRAM_RELATED = {
  'bro-split': ['phul', 'upper-lower-4-day', 'full-body-3-day'],
  phul: ['upper-lower-4-day', 'bro-split', 'push-pull-legs'],
  'arnold-split': ['push-pull-legs', '5-day-hypertrophy-split', 'phul'],
};

const SAFE_PROGRAM_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const PROGRAM_SLUGS = Object.values(PROGRAM_SLUGS_BY_TEMPLATE_TITLE);

function programPath(slug) {
  if (!SAFE_PROGRAM_SLUG.test(slug)) {
    throw new Error(`Invalid program slug for a public URL: ${slug}`);
  }

  return `/programs/${slug}`;
}

const PROGRAM_PDF_SLUGS = ['push-pull-legs'];

const PROGRAM_PDF_SIZES = ['a4', 'letter'];

const PROGRAM_PDF_DIRECTORY = '/downloads/programs';

const SAFE_LOCALE_PREFIX = /^[a-z]{2}(-[a-z]{2})?$/;

function programPdfFile(slug, localePrefix, size) {
  programPath(slug);
  if (!SAFE_LOCALE_PREFIX.test(localePrefix)) {
    throw new Error(`Invalid locale prefix for a program PDF: ${localePrefix}`);
  }

  if (!PROGRAM_PDF_SIZES.includes(size)) {
    throw new Error(`Invalid paper size for a program PDF: ${size}`);
  }

  return `musclog-${slug}-${localePrefix}-${size}.pdf`;
}

// Manrope, the PDF's embedded font, has no Chinese glyphs. Share the English download.
function programPdfPrefix(localePrefix) {
  // TODO: add font that can write with chinese glyphs
  return localePrefix === 'zh-cn' ? 'en' : localePrefix;
}

function programPdfPath(slug, localePrefix, size) {
  const file = programPdfFile(slug, programPdfPrefix(localePrefix), size);
  return `${PROGRAM_PDF_DIRECTORY}/${file}`;
}

module.exports = {
  PROGRAM_GUIDE_POSTS,
  PROGRAM_PDF_DIRECTORY,
  PROGRAM_PDF_SIZES,
  PROGRAM_PDF_SLUGS,
  PROGRAM_RELATED,
  PROGRAM_SLUGS,
  PROGRAM_SLUGS_BY_TEMPLATE_TITLE,
  SAFE_PROGRAM_SLUG,
  programPath,
  programPdfFile,
  programPdfPath,
  programPdfPrefix,
};
