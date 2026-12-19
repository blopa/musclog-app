#!/usr/bin/env node
/* eslint-disable no-undef */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const { SITE_ORIGIN } = require('./generate-web-seo-files');

const MANIFEST_FILE = 'sitemap-lastmod.json';
const FINGERPRINT_VERSION = 1;
const FETCH_ATTEMPTS = 3;
const FETCH_TIMEOUT_MS = 30_000;

function pageText(html) {
  const body = html.match(/<main[\s>][\s\S]*<\/main>/)?.[0] ?? '';
  const title = html.match(/<title[^>]*>([^<]*)<\/title>/)?.[1] ?? '';
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
  const text = body
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return [title, description, text].join('\n');
}

function fingerprint(html) {
  return crypto.createHash('sha256').update(pageText(html)).digest('hex').slice(0, 16);
}

function nextManifest(previous, fingerprints, today) {
  const known = previous?.version === FINGERPRINT_VERSION ? previous.pages : null;
  const pages = {};

  for (const [urlPath, hash] of Object.entries(fingerprints)) {
    const before = known?.[urlPath];
    let lastmod = known ? today : undefined;
    if (before?.hash === hash) {
      lastmod = before.lastmod;
    }

    pages[urlPath] = lastmod ? { hash, lastmod } : { hash };
  }

  return { version: FINGERPRINT_VERSION, pages };
}

function sitemapPaths(sitemapXml) {
  return [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
}

function withLastmod(sitemapXml, manifest) {
  return sitemapXml.replace(/<loc>([^<]+)<\/loc>/g, (loc, url) => {
    const lastmod = manifest.pages[new URL(url).pathname]?.lastmod;

    return lastmod ? `${loc}\n    <lastmod>${lastmod}</lastmod>` : loc;
  });
}

function readPage(distDir, urlPath) {
  const relative = urlPath.replace(/^\/|\/$/g, '');
  const file = [`${relative}.html`, path.join(relative, 'index.html')]
    .map((candidate) => path.join(distDir, candidate))
    .find((candidate) => fs.existsSync(candidate));

  return file ? fs.readFileSync(file, 'utf8') : null;
}

function stampSitemap(distDir, previous, today) {
  const sitemapFile = path.join(distDir, 'sitemap.xml');
  const sitemapXml = fs.readFileSync(sitemapFile, 'utf8');
  const fingerprints = {};

  for (const urlPath of sitemapPaths(sitemapXml)) {
    const html = readPage(distDir, urlPath);
    if (html === null) {
      throw new Error(`The sitemap lists ${urlPath}, which the export did not build`);
    }

    fingerprints[urlPath] = fingerprint(html);
  }

  const manifest = nextManifest(previous, fingerprints, today);
  fs.writeFileSync(sitemapFile, withLastmod(sitemapXml, manifest));
  fs.writeFileSync(path.join(distDir, MANIFEST_FILE), `${JSON.stringify(manifest)}\n`);

  return manifest;
}

async function fetchPublishedManifest({ fetchImpl = fetch, attempts = FETCH_ATTEMPTS } = {}) {
  let failure;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetchImpl(`${SITE_ORIGIN}/${MANIFEST_FILE}`, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (response.status === 404) {
        return null;
      }

      if (response.ok) {
        return await response.json();
      }

      failure = new Error(`HTTP ${response.status}`);
    } catch (error) {
      failure = error;
    }
  }

  throw failure;
}

async function main() {
  const distDir = path.join(__dirname, '..', 'dist');
  let previous;

  try {
    previous = await fetchPublishedManifest();
  } catch (error) {
    console.warn(`::warning::stamp-sitemap-lastmod: published dates unreadable (${error.message})`);
    return;
  }

  const manifest = stampSitemap(distDir, previous, new Date().toISOString().slice(0, 10));
  const pages = Object.values(manifest.pages);

  console.log(
    `stamp-sitemap-lastmod: dated ${pages.filter((page) => page.lastmod).length} of ${pages.length} pages`
  );
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = {
  fetchPublishedManifest,
  FINGERPRINT_VERSION,
  fingerprint,
  MANIFEST_FILE,
  nextManifest,
  stampSitemap,
  withLastmod,
};
