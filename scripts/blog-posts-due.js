#!/usr/bin/env node
/* eslint-disable no-undef */

const fs = require('node:fs');
const path = require('node:path');

const { blogDateKey } = require('../components/website/blogRoutes');

const POSTS_DIRECTORY = path.join(__dirname, '..', 'app', '(website)', 'posts');
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/;
const DATE_LINE = /^date:\s*['"]?(\d{4}-\d{2}-\d{2})/m;

function postDates(directory = POSTS_DIRECTORY) {
  const dates = [];

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      dates.push(...postDates(entryPath));
    } else if (entry.isFile() && /\.md$/i.test(entry.name)) {
      const frontmatter = fs.readFileSync(entryPath, 'utf8').match(FRONTMATTER)?.[1] ?? '';
      const date = frontmatter.match(DATE_LINE)?.[1];
      if (date) {
        dates.push(date);
      }
    }
  }

  return dates;
}

function isDeployDue({ event, dates, today }) {
  return event !== 'schedule' || dates.includes(today);
}

function main() {
  const today = blogDateKey();
  const due = isDeployDue({
    event: process.env.GITHUB_EVENT_NAME,
    dates: postDates(),
    today,
  });
  const line = `due=${due}`;

  console.log(`${line} (${process.env.GITHUB_EVENT_NAME ?? 'local'}, ${today})`);
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
  }
}

if (require.main === module) {
  main();
}

module.exports = { isDeployDue, postDates };
