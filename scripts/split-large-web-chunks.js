#!/usr/bin/env node
/* eslint-disable no-undef */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CHUNK_DIRECTORY = path.join('_expo', 'static', 'js', 'web');
const MIB = 1024 * 1024;
const SPLIT_ABOVE_BYTES = 20 * MIB;
const PART_BYTES = 12 * MIB;
const MODULE_START = /^__d\(/;

function partFileName(fileName, partNumber) {
  return partNumber === 1 ? fileName : fileName.replace(/\.js$/, `-part${partNumber}.js`);
}

function moduleUnits(source) {
  const units = [];

  for (const line of source.split('\n')) {
    if (units.length === 0 || MODULE_START.test(line)) {
      units.push([line]);
    } else {
      units[units.length - 1].push(line);
    }
  }

  return units;
}

function splitChunkSource(source, partBytes = PART_BYTES) {
  const parts = [];
  let current = [];
  let currentBytes = 0;

  for (const unit of moduleUnits(source)) {
    const unitText = unit.join('\n');
    const unitBytes = Buffer.byteLength(unitText) + 1;

    if (current.length > 0 && currentBytes + unitBytes > partBytes) {
      parts.push(current.join('\n'));
      current = [];
      currentBytes = 0;
    }

    current.push(unitText);
    currentBytes += unitBytes;
  }

  if (current.length > 0) {
    parts.push(current.join('\n'));
  }

  return parts.map((part, index) => (index < parts.length - 1 ? `${part}\n` : part));
}

function countModules(source) {
  return source.split('\n').filter((line) => MODULE_START.test(line)).length;
}

function assertSplitIsSound(source, parts, fileName) {
  if (parts.join('') !== source) {
    throw new Error(`${fileName}: the parts do not add up to the original file`);
  }

  const modules = parts.reduce((total, part) => total + countModules(part), 0);
  if (modules !== countModules(source)) {
    throw new Error(`${fileName}: the split lost or duplicated a module`);
  }

  parts.forEach((part, index) => {
    try {
      new vm.Script(part, { filename: partFileName(fileName, index + 1) });
    } catch (error) {
      throw new Error(`${fileName}: part ${index + 1} is not valid JavaScript (${error.message})`);
    }
  });
}

function escapeForRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function patchHtml(html, fileName, partNames) {
  const url = `/${CHUNK_DIRECTORY.split(path.sep).join('/')}/${fileName}`;
  const quotedUrl = escapeForRegExp(url);
  const scriptTag = new RegExp(`<script\\b[^>]*\\bsrc="${quotedUrl}"[^>]*></script>`, 'g');
  const preloadTag = new RegExp(`<link\\b[^>]*\\bhref="${quotedUrl}"[^>]*/?>`, 'g');
  const withPartsOf = (tag) =>
    tag + partNames.map((partName) => tag.split(fileName).join(partName)).join('');
  let scriptTags = 0;

  const patched = html
    .replace(scriptTag, (tag) => {
      scriptTags += 1;

      return withPartsOf(tag);
    })
    .replace(preloadTag, withPartsOf);

  return { html: patched, scriptTags };
}

function listHtmlFiles(directory) {
  const files = [];

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listHtmlFiles(entryPath));
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      files.push(entryPath);
    }
  }

  return files;
}

function splitLargeChunks({
  distDir,
  splitAboveBytes = SPLIT_ABOVE_BYTES,
  partBytes = PART_BYTES,
  log = () => {},
}) {
  const chunkDir = path.join(distDir, CHUNK_DIRECTORY);
  const large = fs.existsSync(chunkDir)
    ? fs
        .readdirSync(chunkDir)
        .filter((name) => name.endsWith('.js'))
        .filter((name) => fs.statSync(path.join(chunkDir, name)).size > splitAboveBytes)
    : [];

  if (large.length === 0) {
    log('split-large-web-chunks: no chunk is over the limit, nothing to split');

    return [];
  }

  const plans = large.map((fileName) => {
    const source = fs.readFileSync(path.join(chunkDir, fileName), 'utf8');
    const parts = splitChunkSource(source, partBytes);
    assertSplitIsSound(source, parts, fileName);

    return {
      fileName,
      parts,
      partNames: parts.slice(1).map((_part, index) => partFileName(fileName, index + 2)),
      referencedBy: 0,
    };
  });

  const htmlFiles = listHtmlFiles(distDir);
  const patches = [];

  for (const htmlFile of htmlFiles) {
    let html = fs.readFileSync(htmlFile, 'utf8');
    let changed = false;

    for (const plan of plans) {
      if (!html.includes(plan.fileName)) {
        continue;
      }

      const result = patchHtml(html, plan.fileName, plan.partNames);
      if (result.scriptTags === 0) {
        throw new Error(
          `${path.relative(distDir, htmlFile)} names ${plan.fileName} but has no script tag for it`
        );
      }

      html = result.html;
      plan.referencedBy += 1;
      changed = true;
    }

    if (changed) {
      patches.push([htmlFile, html]);
    }
  }

  for (const plan of plans) {
    if (plan.referencedBy === 0) {
      throw new Error(
        `${plan.fileName} is over the limit but no page loads it with a script tag, so it is ` +
          'loaded on demand and its parts would never be fetched'
      );
    }
  }

  for (const plan of plans) {
    plan.parts.forEach((part, index) => {
      fs.writeFileSync(path.join(chunkDir, partFileName(plan.fileName, index + 1)), part);
    });
  }

  for (const [htmlFile, html] of patches) {
    fs.writeFileSync(htmlFile, html);
  }

  for (const plan of plans) {
    log(
      `split-large-web-chunks: ${plan.fileName} is now ${plan.parts.length} files, ` +
        `${plan.referencedBy} pages load them`
    );
  }

  return plans.map(({ fileName, partNames }) => ({ fileName, partNames }));
}

function main() {
  splitLargeChunks({ distDir: path.join(__dirname, '..', 'dist'), log: console.log });
}

if (require.main === module) {
  main();
}

module.exports = {
  CHUNK_DIRECTORY,
  PART_BYTES,
  SPLIT_ABOVE_BYTES,
  moduleUnits,
  partFileName,
  patchHtml,
  splitChunkSource,
  splitLargeChunks,
};
