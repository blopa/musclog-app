/* eslint-disable no-undef */
/**
 * Copies an allowlisted subset of BLE Scale Sync (GPL-3.0, github.com/KristianP26/ble-scale-sync)
 * into vendor/ble-scale-sync/, rewritten so Hermes can run it.
 *
 *   node scripts/vendor-ble-scale-sync.js --tag v1.43.0          resolve the tag, download, rewrite
 *   node scripts/vendor-ble-scale-sync.js                         redo the commit upstream.json pins
 *   node scripts/vendor-ble-scale-sync.js --from <dir> --tag <tag> --commit <sha>   an extracted tree
 *
 * It runs by hand, never in CI. Everything under vendor/ble-scale-sync/{src,tests}, LICENSE and
 * upstream.json is written here and nowhere else: a hand edit fails
 * scripts/__tests__/vendorBleScaleSync.test.ts. shims/ and __tests__/ are ours and are not touched.
 *
 * Every rewrite is a named rule with a count recorded in upstream.json. A rule that matches
 * nothing aborts the run, so an upstream change that makes a rule obsolete or breaks it is noticed
 * instead of silently shipping untransformed code.
 */
const crypto = require('crypto');
const fs = require('fs');
const https = require('https');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ts = require('typescript');

const UPSTREAM_REPO = 'KristianP26/ble-scale-sync';
const ROOT = path.join(__dirname, '..');
const VENDOR_DIR = path.join(ROOT, 'vendor', 'ble-scale-sync');
const MANIFEST_PATH = path.join(VENDOR_DIR, 'upstream.json');
const SHIMS_DIR = path.join(VENDOR_DIR, 'shims');
const OWNED_PATHS = ['src', 'tests', 'LICENSE', 'upstream.json'];

const ADAPTERS = [
  { name: 'QN Scale', entry: 'src/scales/qn-scale/index.ts', fixtureFamily: 'qn' },
  { name: 'Standard GATT (BCS/WSS)', entry: 'src/scales/standard-gatt.ts', fixtureFamily: 'sig' },
];

const SESSION_DRIVER_ENTRIES = ['src/ble/shared.ts'];

const SHIM_REDIRECTS = {
  'src/ble/types': 'bleTypes',
  'src/logger': 'logger',
  'src/config/schema': 'configTypes',
  'src/config/resolve': 'configTypes',
  'tests/helpers/replay/session': 'replayTypes',
};

const NODE_BUILTIN_SHIMS = { 'node:crypto': 'crypto' };

const ALLOWED_BARE_SPECIFIERS = new Set(['buffer', 'zod']);

const FORBIDDEN_AFTER_TRANSFORM = [
  [/\bprocess\b/, 'process'],
  [/\brequire\s*\(/, 'require('],
  [/\bimport\.meta\b/, 'import.meta'],
  [/['"]node:/, 'node: specifier'],
];

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function parseArgs(argv) {
  const args = { tag: null, commit: null, from: null };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--tag') {
      args.tag = argv[++i];
    } else if (flag === '--commit') {
      args.commit = argv[++i];
    } else if (flag === '--from') {
      args.from = argv[++i];
    } else {
      throw new Error(`unknown argument ${flag}`);
    }
  }

  return args;
}

function request(url, headers = {}) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'user-agent': 'vendor-ble-scale-sync', ...headers } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          resolve(request(new URL(res.headers.location, url).toString(), headers));
          return;
        }

        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`${url} answered ${res.statusCode}`));
          return;
        }

        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      })
      .on('error', reject);
  });
}

async function resolveTagToCommit(tag) {
  const ref = JSON.parse(
    (await request(`https://api.github.com/repos/${UPSTREAM_REPO}/git/ref/tags/${tag}`)).toString()
  );
  if (ref.object.type === 'commit') {
    return ref.object.sha;
  }

  const annotated = JSON.parse((await request(ref.object.url)).toString());

  return annotated.object.sha;
}

async function downloadTree(commit) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-bss-'));
  const archive = path.join(work, 'upstream.tar.gz');
  fs.writeFileSync(
    archive,
    await request(`https://codeload.github.com/${UPSTREAM_REPO}/tar.gz/${commit}`)
  );
  const extracted = path.join(work, 'tree');
  fs.mkdirSync(extracted);
  execFileSync('tar', ['xzf', archive, '-C', extracted]);
  const [top] = fs.readdirSync(extracted);

  return path.join(extracted, top);
}

function resolveRelative(fromPath, specifier, upstreamRoot) {
  const stripped = specifier.replace(/\.js$/, '');
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(fromPath), stripped));
  for (const candidate of [`${base}.ts`, `${base}/index.ts`]) {
    if (fs.existsSync(path.join(upstreamRoot, candidate))) {
      return { base, file: candidate };
    }
  }

  return { base, file: null };
}

function relativeSpecifier(fromPath, shimName) {
  const relative = path.posix.relative(
    path.posix.dirname(fromPath),
    path.posix.join('shims', shimName)
  );

  return relative.startsWith('.') ? relative : `./${relative}`;
}

function shimExports(shimName) {
  const file = path.join(SHIMS_DIR, `${shimName}.ts`);
  if (!fs.existsSync(file)) {
    throw new Error(`shim ${shimName}.ts is missing from vendor/ble-scale-sync/shims`);
  }

  const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true);
  const names = new Set();
  for (const statement of sf.statements) {
    const exported = statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) {
      continue;
    }

    if (ts.isVariableStatement(statement)) {
      statement.declarationList.declarations.forEach((d) => names.add(d.name.getText(sf)));
    } else if (statement.name) {
      names.add(statement.name.text);
    }
  }

  return names;
}

function transformSource(upstreamPath, source, upstreamRoot, counters) {
  const sf = ts.createSourceFile(upstreamPath, source, ts.ScriptTarget.ES2022, true);
  const edits = [];
  const dependencies = new Set();
  const shimImports = [];
  let usesBuffer = false;
  let importsBuffer = false;

  const count = (rule) => {
    counters[rule] = (counters[rule] ?? 0) + 1;
  };

  const rewriteSpecifier = (literal, namedImports) => {
    const specifier = literal.text;
    const quote = source[literal.getStart(sf)];
    const replace = (next) =>
      edits.push({
        start: literal.getStart(sf),
        end: literal.getEnd(),
        text: `${quote}${next}${quote}`,
      });

    if (specifier.startsWith('node:')) {
      const shim = NODE_BUILTIN_SHIMS[specifier];
      if (!shim) {
        throw new Error(`${upstreamPath}: unexpected builtin ${specifier}`);
      }

      replace(relativeSpecifier(upstreamPath, shim));
      count(`redirect ${specifier}`);
      shimImports.push({ shim, names: namedImports, from: upstreamPath });

      return;
    }

    if (!specifier.startsWith('.')) {
      if (!ALLOWED_BARE_SPECIFIERS.has(specifier)) {
        throw new Error(`${upstreamPath}: unexpected package import ${specifier}`);
      }

      if (specifier === 'buffer') {
        importsBuffer = true;
      }

      return;
    }

    const { base, file } = resolveRelative(upstreamPath, specifier, upstreamRoot);
    const shim = SHIM_REDIRECTS[base];
    if (shim) {
      replace(relativeSpecifier(upstreamPath, shim));
      count(`redirect ${base}`);
      shimImports.push({ shim, names: namedImports, from: upstreamPath });

      return;
    }

    if (!file) {
      throw new Error(`${upstreamPath}: cannot resolve ${specifier}`);
    }

    dependencies.add(file);
    if (specifier.endsWith('.js')) {
      replace(specifier.slice(0, -3));
      count('strip .js import suffix');
    }
  };

  const namesOf = (node) => {
    const clause = node.importClause ?? node.exportClause;
    const bindings = clause?.namedBindings ?? clause;
    if (bindings && bindings.elements) {
      return bindings.elements.map((e) => (e.propertyName ?? e.name).text);
    }

    return [];
  };

  const visit = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      rewriteSpecifier(node.moduleSpecifier, namesOf(node));
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      rewriteSpecifier(node.moduleSpecifier, namesOf(node));
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      rewriteSpecifier(node.arguments[0], []);
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      rewriteSpecifier(node.argument.literal, []);
    } else if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'write' &&
      ts.isPropertyAccessExpression(node.expression.expression) &&
      node.expression.expression.name.text === 'stdout' &&
      ts.isIdentifier(node.expression.expression.expression) &&
      node.expression.expression.expression.text === 'process'
    ) {
      edits.push({ start: node.getStart(sf), end: node.getEnd(), text: 'undefined' });
      count('process.stdout.write(...) to undefined');

      return;
    } else if (
      ts.isPropertyAccessExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'process' &&
      node.expression.name.text === 'env'
    ) {
      edits.push({
        start: node.expression.getStart(sf),
        end: node.expression.getEnd(),
        text: '({} as Record<string, string | undefined>)',
      });
      count('process.env to an empty record');

      return;
    } else if (
      ts.isIdentifier(node) &&
      node.text === 'Buffer' &&
      !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) &&
      !ts.isImportSpecifier(node.parent)
    ) {
      usesBuffer = true;
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);

  if (usesBuffer && !importsBuffer) {
    edits.push({ start: 0, end: 0, text: "import { Buffer } from 'buffer';\n" });
    count('explicit Buffer import');
  }

  let output = source;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    output = output.slice(0, edit.start) + edit.text + output.slice(edit.end);
  }

  return { output, dependencies, shimImports };
}

function collectFixtureNames(source, names) {
  const sf = ts.createSourceFile('fixture.ts', source, ts.ScriptTarget.ES2022, true);
  const visit = (node) => {
    if (ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) {
      const name = node.name;
      if (ts.isStringLiteral(name) || ts.isIdentifier(name)) {
        names.add(name.text);
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
}

function fixtureAdapterName(source) {
  const match = /^\s*adapter:\s*'([^']+)'/m.exec(source);

  return match ? match[1] : null;
}

function selectFixtureEntries(upstreamRoot) {
  const wanted = new Map(ADAPTERS.map((a) => [a.name, a.fixtureFamily]));
  const selected = [];
  for (const family of new Set(wanted.values())) {
    const dir = path.join(upstreamRoot, 'tests', 'fixtures', family);
    for (const file of fs.readdirSync(dir).sort()) {
      if (!file.endsWith('.ts')) {
        continue;
      }

      const source = fs.readFileSync(path.join(dir, file), 'utf8');
      const adapter = fixtureAdapterName(source);
      if (adapter && wanted.get(adapter) === family) {
        selected.push(`tests/fixtures/${family}/${file}`);
      }
    }
  }

  return selected;
}

function vendor(upstreamRoot) {
  const counters = {};
  const queue = [
    ...ADAPTERS.map((a) => a.entry),
    ...SESSION_DRIVER_ENTRIES,
    ...selectFixtureEntries(upstreamRoot),
  ];
  const seen = new Set();
  const outputs = new Map();
  const shimUses = [];

  while (queue.length > 0) {
    const file = queue.shift();
    if (seen.has(file)) {
      continue;
    }

    seen.add(file);
    const { output, dependencies, shimImports } = transformSource(
      file,
      fs.readFileSync(path.join(upstreamRoot, file), 'utf8'),
      upstreamRoot,
      counters
    );
    outputs.set(file, output);
    shimUses.push(...shimImports);
    queue.push(...dependencies);
  }

  for (const use of shimUses) {
    if (use.names.length === 0) {
      continue;
    }

    const available = shimExports(use.shim);
    for (const name of use.names) {
      if (!available.has(name)) {
        throw new Error(`${use.from} imports ${name} but shims/${use.shim}.ts does not export it`);
      }
    }
  }

  const fixtureNames = new Set();
  for (const [file, output] of outputs) {
    if (file.startsWith('tests/fixtures/')) {
      collectFixtureNames(output, fixtureNames);
    }
  }

  for (const family of new Set(ADAPTERS.map((a) => a.fixtureFamily))) {
    const dir = path.join(upstreamRoot, 'tests', 'golden', 'sessions', family);
    for (const golden of fs.readdirSync(dir).sort()) {
      if (golden.endsWith('.json') && fixtureNames.has(golden.slice(0, -5))) {
        const rel = `tests/golden/sessions/${family}/${golden}`;
        outputs.set(rel, fs.readFileSync(path.join(upstreamRoot, rel), 'utf8'));
        counters['copy golden session'] = (counters['copy golden session'] ?? 0) + 1;
      }
    }
  }

  outputs.set('LICENSE', fs.readFileSync(path.join(upstreamRoot, 'LICENSE'), 'utf8'));

  for (const [file, text] of outputs) {
    if (!file.endsWith('.ts')) {
      continue;
    }

    for (const [pattern, label] of FORBIDDEN_AFTER_TRANSFORM) {
      if (pattern.test(text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''))) {
        throw new Error(`${file}: ${label} survived the rewrite`);
      }
    }
  }

  const required = [
    'strip .js import suffix',
    'explicit Buffer import',
    'process.env to an empty record',
    'process.stdout.write(...) to undefined',
    'copy golden session',
    ...Object.keys(SHIM_REDIRECTS).map((base) => `redirect ${base}`),
    ...Object.keys(NODE_BUILTIN_SHIMS).map((name) => `redirect ${name}`),
  ];
  const idle = required.filter((rule) => !counters[rule]);
  if (idle.length > 0) {
    throw new Error(`rewrite rules that matched nothing: ${idle.join(', ')}`);
  }

  return { outputs, counters };
}

function writeVendorTree(outputs) {
  for (const owned of OWNED_PATHS) {
    fs.rmSync(path.join(VENDOR_DIR, owned), { recursive: true, force: true });
  }

  const files = {};
  for (const file of [...outputs.keys()].sort()) {
    const target = path.join(VENDOR_DIR, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, outputs.get(file));
    files[file] = sha256(Buffer.from(outputs.get(file)));
  }

  return files;
}

function listVendoredFiles() {
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        found.push(toPosix(path.relative(VENDOR_DIR, full)));
      }
    }
  };

  for (const owned of OWNED_PATHS) {
    const full = path.join(VENDOR_DIR, owned);
    if (!fs.existsSync(full)) {
      continue;
    }

    if (fs.statSync(full).isDirectory()) {
      walk(full);
    } else {
      found.push(owned);
    }
  }

  return found.filter((f) => f !== 'upstream.json').sort();
}

function verifyVendorTree() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const problems = [];
  const listed = Object.keys(manifest.files);
  for (const file of listed) {
    const full = path.join(VENDOR_DIR, file);
    if (!fs.existsSync(full)) {
      problems.push(`missing ${file}`);
    } else if (sha256(fs.readFileSync(full)) !== manifest.files[file]) {
      problems.push(`changed ${file}`);
    }
  }

  for (const file of listVendoredFiles()) {
    if (!(file in manifest.files)) {
      problems.push(`unlisted ${file}`);
    }
  }

  return { manifest, problems };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const pinned = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    : null;
  const tag = args.tag ?? pinned?.tag;
  if (!tag) {
    throw new Error('pass --tag, there is no upstream.json to repeat');
  }

  const commit = args.commit ?? (args.tag ? await resolveTagToCommit(tag) : pinned.commit);
  const upstreamRoot = args.from ? path.resolve(args.from) : await downloadTree(commit);

  const upstreamPackage = JSON.parse(
    fs.readFileSync(path.join(upstreamRoot, 'package.json'), 'utf8')
  );
  if (upstreamPackage.name !== 'ble-scale-sync' || `v${upstreamPackage.version}` !== tag) {
    throw new Error(`the tree is ${upstreamPackage.name} ${upstreamPackage.version}, not ${tag}`);
  }

  const { outputs, counters } = vendor(upstreamRoot);
  const files = writeVendorTree(outputs);
  const manifest = {
    repo: `https://github.com/${UPSTREAM_REPO}`,
    tag,
    commit,
    license: 'GPL-3.0',
    adapters: ADAPTERS.map(({ name, entry }) => ({ name, entry })),
    rules: Object.fromEntries(Object.entries(counters).sort(([a], [b]) => a.localeCompare(b))),
    files,
  };
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`vendored ${Object.keys(files).length} files from ${tag} (${commit})`);
  for (const [rule, total] of Object.entries(manifest.rules)) {
    console.log(`  ${total}\t${rule}`);
  }
}

module.exports = {
  ADAPTERS,
  MANIFEST_PATH,
  VENDOR_DIR,
  verifyVendorTree,
  listVendoredFiles,
};

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
