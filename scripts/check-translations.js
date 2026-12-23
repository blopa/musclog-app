#!/usr/bin/env node
/* eslint-disable no-undef */

const fs = require('fs');
const path = require('path');
const glob = require('glob');
const ts = require('typescript');

const TRANSLATION_KEY_PROPERTIES = new Set([
  'titleKey',
  'subtitleKey',
  'descriptionKey',
  'labelKey',
  'messageKey',
  'promptKey',
  'hintKey',
  // Outcome and count wording held in a table (`DIARY_SCOPE_COPY`, `ACTIVITY_SOURCES`).
  'successKey',
  'errorKey',
  'noneKey',
  'countKey',
  'clearLabel',
  'unsetPlaceholder',
]);

// Configuration
const CONFIG = {
  localeDir: path.join(__dirname, '../lang/locales/en-us'),
  sharedLocaleFiles: [path.join(__dirname, '../lang/locales/untranslated.json')],
  scanPaths: [
    '../app/**/*.tsx',
    '../app/**/*.ts',
    '../components/**/*.tsx',
    '../utils/**/*.ts',
    '../hooks/**/*.ts',
    // Non-JSX component modules (registry tables, helpers) were previously invisible to this
    // scan, so translation keys held in them read as unused.
    '../components/**/*.ts',
    '../types/**/*.ts',
    '../services/**/*.ts',
    // Label tables (`Record<…, string>` of whole keys) live in constants/ too.
    '../constants/**/*.ts',
    '../context/**/*.tsx',
    '../context/**/*.ts',
    '../database/**/*.ts',
    '../widgets/**/*.tsx',
    '../widgets/**/*.ts',
    '../data/whatsNew/*.json',
  ],
  ignorePatterns: [
    '**/node_modules/**',
    '**/*.test.tsx',
    '**/*.test.ts',
    '**/*.spec.tsx',
    '**/*.spec.ts',
    '**/__tests__/**',
  ],
};

class TranslationScanner {
  constructor(options = {}) {
    this.existingKeys = new Set();
    this.usedKeys = new Set();
    this.missingKeys = new Set();
    this.filesWithTranslations = new Map();
    this.missingKeyLocations = new Map();
    this.keyToFile = new Map(); // key -> path to JSON file (for cleanup)
    this.namespaceToFile = new Map(); // namespace -> path (for add-missing)
    this.dynamicPrefixes = new Set();
    this.scanErrors = [];
    this.cleanup = options.cleanup || false;
    this.addMissing = options.addMissing || false;
  }

  // Load existing translations from all JSON files in locale directory
  loadExistingTranslations() {
    try {
      const files = [
        ...glob.sync('*.json', { cwd: CONFIG.localeDir, absolute: true }),
        ...CONFIG.sharedLocaleFiles,
      ];
      if (files.length === 0) {
        console.error('[ERROR] No JSON files found in', CONFIG.localeDir);
        process.exit(1);
      }

      for (const filePath of files) {
        const content = fs.readFileSync(filePath, 'utf8');
        const data = JSON.parse(content);
        for (const topLevelKey of Object.keys(data)) {
          this.namespaceToFile.set(topLevelKey, filePath);
          this.extractKeysFromObject(data[topLevelKey], topLevelKey, filePath);
        }
      }

      console.log(
        `Loaded ${this.existingKeys.size} existing translation keys from ${files.length} files`
      );
    } catch (error) {
      console.error('[ERROR] Error loading translation files:', error.message);
      process.exit(1);
    }
  }

  // Recursively extract all keys from nested translation object
  extractKeysFromObject(obj, prefix = '', filePath = null) {
    if (typeof obj !== 'object' || obj === null) {
      if (prefix) {
        this.existingKeys.add(prefix);
        if (filePath) {
          this.keyToFile.set(prefix, filePath);
        }
      }

      return;
    }

    for (const [key, value] of Object.entries(obj)) {
      const fullKey = prefix ? `${prefix}.${key}` : key;

      if (typeof value === 'object' && value !== null) {
        this.extractKeysFromObject(value, fullKey, filePath);
      } else {
        this.existingKeys.add(fullKey);
        if (filePath) {
          this.keyToFile.set(fullKey, filePath);
        }
      }
    }
  }

  // Find all TSX files to scan
  findFilesToScan() {
    const files = [];

    for (const pattern of CONFIG.scanPaths) {
      try {
        const matchedFiles = glob.sync(pattern, {
          cwd: __dirname,
          ignore: CONFIG.ignorePatterns,
          absolute: true,
        });
        files.push(...matchedFiles);
      } catch (error) {
        console.error(`Error processing pattern ${pattern}:`, error.message);
      }
    }

    // glob's `ignore` is matched against the `../`-relative match paths, so the `**/__tests__/**`
    // style entries in CONFIG.ignorePatterns never fire and test files were being scanned. Their
    // `it('...')` descriptions then parse as translation keys via the loose ternary patterns and
    // flood the missing-key report. Re-apply the exclusion on the resolved absolute path.
    const isExcludedFile = (filePath) =>
      /(^|[\\/])(node_modules|__tests__)[\\/]|\.(test|spec)\.tsx?$/.test(filePath);

    return [...new Set(files)].filter((filePath) => !isExcludedFile(filePath));
  }

  // Extract translation keys from a single file
  extractKeysFromFile(filePath) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const fileKeys = new Set();
      if (filePath.endsWith('.json')) {
        const visit = (value) => {
          if (!value || typeof value !== 'object') {
            return;
          }

          for (const [property, child] of Object.entries(value)) {
            if (property.endsWith('Key') && typeof child === 'string') {
              fileKeys.add(child);
              if (!this.existingKeys.has(child)) {
                const locations = this.missingKeyLocations.get(child) ?? [];
                locations.push({
                  file: filePath,
                  line: content.slice(0, content.indexOf(JSON.stringify(child))).split('\n').length,
                });
                this.missingKeyLocations.set(child, locations);
              }
            } else {
              visit(child);
            }
          }
        };

        visit(JSON.parse(content));
        return fileKeys;
      }

      const sourceFile = ts.createSourceFile(
        filePath,
        content,
        ts.ScriptTarget.Latest,
        true,
        filePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
      );

      const addKey = (key, node, dynamic = false) => {
        if (!key || !this.isValidTranslationKey(key)) {
          return;
        }

        fileKeys.add(key);
        if (dynamic) {
          this.dynamicPrefixes.add(key);
        }

        if (this.existingKeys.has(key)) {
          return;
        }

        const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
        const locations = this.missingKeyLocations.get(key) ?? [];
        if (!locations.some((location) => location.file === filePath && location.line === line)) {
          locations.push({ file: filePath, line });
          this.missingKeyLocations.set(key, locations);
        }
      };

      const literalKeys = (node) => {
        if (ts.isStringLiteralLike(node)) {
          return [{ key: node.text, dynamic: false }];
        }

        if (ts.isTemplateExpression(node)) {
          return [{ key: node.head.text.replace(/\.$/, ''), dynamic: true }];
        }

        if (ts.isParenthesizedExpression(node)) {
          return literalKeys(node.expression);
        }

        if (ts.isConditionalExpression(node)) {
          return [...literalKeys(node.whenTrue), ...literalKeys(node.whenFalse)];
        }

        if (
          ts.isBinaryExpression(node) &&
          (node.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
            node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)
        ) {
          return [...literalKeys(node.left), ...literalKeys(node.right)];
        }

        return [];
      };

      const literalKey = (node) => literalKeys(node)[0]?.key;

      const ownTranslationBindings = (scopeNode) => {
        const result = new Map();
        if (ts.isFunctionLike(scopeNode)) {
          for (const param of scopeNode.parameters) {
            if (
              ts.isIdentifier(param.name) &&
              param.type &&
              param.type.getText(sourceFile).includes('TFunction')
            ) {
              result.set(param.name.text, undefined);
            }
          }
        }

        const search = (node) => {
          if (node !== scopeNode && ts.isFunctionLike(node)) {
            return;
          }

          if (
            ts.isVariableDeclaration(node) &&
            ts.isObjectBindingPattern(node.name) &&
            node.initializer &&
            ts.isCallExpression(node.initializer) &&
            ts.isIdentifier(node.initializer.expression) &&
            node.initializer.expression.text === 'useTranslation'
          ) {
            const options = node.initializer.arguments[1];
            let prefix;
            if (options && ts.isObjectLiteralExpression(options)) {
              const keyPrefix = options.properties.find(
                (property) =>
                  ts.isPropertyAssignment(property) &&
                  property.name.getText(sourceFile) === 'keyPrefix'
              );
              if (keyPrefix && ts.isPropertyAssignment(keyPrefix)) {
                prefix = literalKey(keyPrefix.initializer);
              }
            }

            for (const element of node.name.elements) {
              if (
                ts.isIdentifier(element.name) &&
                ((!element.propertyName && element.name.text === 't') ||
                  (element.propertyName &&
                    ts.isIdentifier(element.propertyName) &&
                    element.propertyName.text === 't'))
              ) {
                result.set(element.name.text, prefix);
              }
            }
          }

          ts.forEachChild(node, search);
        };

        search(scopeNode);
        return result;
      };

      const visit = (node, translationBindings) => {
        let bindings = translationBindings;
        if (ts.isSourceFile(node) || ts.isFunctionLike(node)) {
          const ownBindings = ownTranslationBindings(node);
          if (ownBindings.size > 0) {
            bindings = new Map([...translationBindings, ...ownBindings]);
          }
        }

        if (ts.isStringLiteralLike(node) && this.existingKeys.has(node.text)) {
          addKey(node.text, node);
        }

        if (ts.isCallExpression(node) && node.arguments[0]) {
          const isBoundT = ts.isIdentifier(node.expression) && bindings.has(node.expression.text);
          const isI18nT =
            ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 't';
          if (isBoundT || isI18nT) {
            const prefix = isBoundT ? bindings.get(node.expression.text) : undefined;
            for (const { key, dynamic } of literalKeys(node.arguments[0])) {
              addKey(prefix ? `${prefix}.${key}` : key, node.arguments[0], dynamic);
            }
          }
        }

        if (
          ts.isPropertyAssignment(node) &&
          TRANSLATION_KEY_PROPERTIES.has(node.name.getText(sourceFile))
        ) {
          for (const { key, dynamic } of literalKeys(node.initializer)) {
            if (key.includes('.')) {
              addKey(key, node.initializer, dynamic);
            }
          }
        }

        if (
          ts.isJsxAttribute(node) &&
          TRANSLATION_KEY_PROPERTIES.has(node.name.text) &&
          node.initializer &&
          ts.isStringLiteral(node.initializer) &&
          node.initializer.text.includes('.')
        ) {
          addKey(node.initializer.text, node.initializer);
        }

        ts.forEachChild(node, (child) => visit(child, bindings));
      };

      visit(sourceFile, new Map());

      return fileKeys;
    } catch (error) {
      console.error(`[ERROR] Error reading file ${filePath}:`, error.message);
      this.scanErrors.push({ filePath, error });
      return new Set();
    }
  }

  // Scan all files for translation usage
  scanFiles() {
    const files = this.findFilesToScan();
    console.log(`Scanning ${files.length} TSX files...`);

    for (const filePath of files) {
      const keys = this.extractKeysFromFile(filePath);

      if (keys.size > 0) {
        this.filesWithTranslations.set(filePath, keys);
        for (const key of keys) {
          this.usedKeys.add(key);
        }
      }
    }

    console.log(`[OK] Found ${this.usedKeys.size} translation keys in code`);
  }

  // Find missing translations
  findMissingTranslations() {
    // Helper: key exists if it's in existingKeys or is a prefix of an existing key (parent key)
    const keyExists = (key) =>
      this.existingKeys.has(key) ||
      (this.dynamicPrefixes.has(key) &&
        [...this.existingKeys].some((existingKey) => existingKey.startsWith(key))) ||
      [...this.existingKeys].some((existingKey) =>
        [key + '.', key + '_one', key + '_other', key + '_zero'].some((prefix) =>
          existingKey.startsWith(prefix)
        )
      );

    // First, add all exact matches
    for (const key of this.usedKeys) {
      if (!keyExists(key)) {
        this.missingKeys.add(key);
      }
    }

    // Index matching prefixes once, preserving existing key order for each prefix.
    const keysByPrefix = new Map();
    const addPrefix = (prefix, existingKey) => {
      let list = keysByPrefix.get(prefix);
      if (!list) {
        list = [];
        keysByPrefix.set(prefix, list);
      }

      list.push(existingKey);
    };

    for (const existingKey of this.existingKeys) {
      for (let i = 0; i < existingKey.length; i++) {
        if (existingKey[i] === '.' || existingKey[i] === '_') {
          addPrefix(existingKey.slice(0, i), existingKey);
        }
      }

      for (const prefix of this.dynamicPrefixes) {
        if (
          existingKey.startsWith(prefix) &&
          existingKey[prefix.length] !== '.' &&
          existingKey[prefix.length] !== '_'
        ) {
          addPrefix(prefix, existingKey);
        }
      }
    }

    // Set iteration includes newly added keys, so retain chained prefix expansion.
    for (const usedKey of this.usedKeys) {
      for (const existingKey of keysByPrefix.get(usedKey) || []) {
        this.usedKeys.add(existingKey);
      }
    }

    // Recalculate missing keys (only report if key doesn't exist and isn't a parent of existing keys)
    this.missingKeys.clear();
    for (const key of this.usedKeys) {
      if (!keyExists(key)) {
        this.missingKeys.add(key);
      }
    }
  }

  // Check if a key is a valid translation key
  isValidTranslationKey(key) {
    // Exclude empty strings, single characters, obvious non-keys
    if (!key || key.length < 2) {
      return false;
    }

    // Exclude keys that look like file paths, URLs, or code
    if (key.includes('/') || key.includes('node_modules') || key.includes('.d.ts')) {
      return false;
    }

    // Exclude keys that are just symbols or numbers
    if (/^[^a-zA-Z]+$/.test(key) && key.length < 3) {
      return false;
    }

    // Exclude obvious code patterns
    if (key.includes('function') || key.includes('const') || key.includes('return')) {
      return false;
    }

    // Exclude boundary strings and form data
    if (['------', 'content-disposition'].some((s) => key.includes(s))) {
      return false;
    }

    return true;
  }

  // Remove unused translations from the locale files (per-file)
  cleanupUnusedTranslations() {
    const unusedKeys = [...this.existingKeys].filter((key) => !this.usedKeys.has(key));

    if (unusedKeys.length === 0) {
      console.log('\n[OK] No unused translations to remove.');
      return;
    }

    const keysByFile = new Map();
    for (const key of unusedKeys) {
      const filePath = this.keyToFile.get(key);
      if (filePath) {
        if (!keysByFile.has(filePath)) {
          keysByFile.set(filePath, []);
        }

        keysByFile.get(filePath).push(key);
      }
    }

    try {
      for (const [filePath, keys] of keysByFile) {
        const content = fs.readFileSync(filePath, 'utf8');
        const data = JSON.parse(content);
        for (const topLevelKey of Object.keys(data)) {
          this.removeUnusedKeysFromObject(data[topLevelKey], keys, topLevelKey);
        }

        const cleanedContent = JSON.stringify(data, null, 2) + '\n';
        fs.writeFileSync(filePath, cleanedContent, 'utf8');
      }

      console.log(
        `\nRemoved ${unusedKeys.length} unused translations from ${keysByFile.size} file(s)`
      );
      console.log('Original files have been overwritten.');
    } catch (error) {
      console.error('[ERROR] Error cleaning up translations:', error.message);
    }
  }

  // Recursively remove unused keys from an object (prefix used for fullKey)
  removeUnusedKeysFromObject(obj, unusedKeys, prefix = '') {
    const keysToRemove = [];

    for (const [key, value] of Object.entries(obj)) {
      const fullKey = prefix ? `${prefix}.${key}` : key;

      if (typeof value === 'object' && value !== null) {
        this.removeUnusedKeysFromObject(value, unusedKeys, fullKey);
        if (Object.keys(value).length === 0) {
          keysToRemove.push(key);
        }
      } else if (unusedKeys.includes(fullKey)) {
        keysToRemove.push(key);
      }
    }

    for (const key of keysToRemove) {
      delete obj[key];
    }
  }
  generateReport() {
    console.log('\n' + '='.repeat(60));
    console.log('TRANSLATION SCAN REPORT');
    console.log('='.repeat(60));

    console.log(`\nSUMMARY:`);
    console.log(`   • Existing translations: ${this.existingKeys.size}`);
    console.log(`   • Used translations in code: ${this.usedKeys.size}`);
    console.log(`   • Missing translations: ${this.missingKeys.size}`);

    if (this.missingKeys.size > 0) {
      console.log(`\n[ERROR] MISSING TRANSLATIONS (${this.missingKeys.size}):`);
      console.log('─'.repeat(40));

      // Group missing keys by file for better context
      const missingByFile = new Map();

      for (const key of this.missingKeys) {
        const locations = this.missingKeyLocations.get(key) || [];
        for (const location of locations) {
          const relativePath = path.relative(process.cwd(), location.file);
          if (!missingByFile.has(relativePath)) {
            missingByFile.set(relativePath, []);
          }

          missingByFile.get(relativePath).push({ key, line: location.line });
        }
      }

      for (const [filePath, missingInfos] of missingByFile) {
        const relativePath = path.relative(process.cwd(), filePath);
        console.log(`\n${relativePath}:`);
        for (const { key, line } of missingInfos) {
          console.log(`   • ${key} (line ${line})`);
        }
      }

      console.log('\nSUGGESTED ADDITIONS (per-namespace in lang/locales/en-us/*.json):');
      console.log('{');

      const sortedMissing = Array.from(this.missingKeys)
        .sort()
        .filter((key) => {
          return (key.includes('.') || key.includes('_')) && !key.includes(' ');
        });

      for (const key of sortedMissing) {
        console.log(`  "${key}": "TODO add this translation",`);
      }

      console.log('}');

      // Only add missing keys to locale files if the user explicitly passed --add-missing
      if (this.addMissing) {
        try {
          const missingByNamespace = new Map();
          for (const key of sortedMissing) {
            const ns = key.split('.')[0];
            if (!missingByNamespace.has(ns)) {
              missingByNamespace.set(ns, []);
            }

            missingByNamespace.get(ns).push(key);
          }

          let addedCount = 0;
          for (const [namespace, keys] of missingByNamespace) {
            const filePath = this.namespaceToFile.get(namespace);
            if (!filePath) {
              console.log(
                `\n[WARN] No locale file for namespace "${namespace}". Add keys manually or create ${path.join(CONFIG.localeDir, namespace + '.json')}.`
              );
              continue;
            }

            const backupPath = `${filePath}.bak.${Date.now()}`;
            fs.copyFileSync(filePath, backupPath);
            console.log(`\nBackup: ${path.relative(process.cwd(), backupPath)}`);

            const content = fs.readFileSync(filePath, 'utf8');
            const data = JSON.parse(content);
            const rootKey = Object.keys(data)[0];
            if (!rootKey) {
              continue;
            }

            let node = data[rootKey];

            for (const key of keys) {
              const parts = key.split('.');
              if (parts[0] !== rootKey) {
                continue;
              }

              const keyParts = parts.slice(1);
              let n = node;
              for (let i = 0; i < keyParts.length; i++) {
                const part = keyParts[i];
                if (i === keyParts.length - 1) {
                  if (n[part] === undefined) {
                    n[part] = this.generateDefaultValue(key);
                    addedCount++;
                  }
                } else {
                  if (n[part] === undefined || typeof n[part] !== 'object') {
                    n[part] = {};
                  }

                  n = n[part];
                }
              }
            }

            const newContent = JSON.stringify(data, null, 2) + '\n';
            fs.writeFileSync(filePath, newContent, 'utf8');
          }

          if (addedCount > 0) {
            console.log(
              `\nAdded ${addedCount} missing key(s) to locale files in ${CONFIG.localeDir}`
            );
          }
        } catch (err) {
          console.error('[ERROR] Failed to add missing keys to locale files:', err.message || err);
        }
      } else {
        console.log(
          '\n[INFO] Missing keys not added. Re-run with --add-missing or -a to auto-insert them into the locale files.'
        );
      }
    } else {
      console.log('\n[OK] All translations found! No missing keys detected.');
    }

    // Find unused translations
    const unusedKeys = [...this.existingKeys].filter((key) => !this.usedKeys.has(key));
    if (unusedKeys.length > 0) {
      console.log(`\n[WARN] UNUSED TRANSLATIONS (${unusedKeys.length}):`);
      console.log('─'.repeat(40));
      for (const key of unusedKeys.sort()) {
        console.log(`   • ${key}`);
      }

      console.log('\nConsider removing these unused keys to keep your translation file clean.');
    }

    console.log('\n' + '='.repeat(60));

    // Perform cleanup if requested (before exit code check)
    if (this.cleanup) {
      this.cleanupUnusedTranslations();
    }

    // Exit with error code if missing translations found (but only if not cleaning up)
    if ((this.missingKeys.size > 0 || this.scanErrors.length > 0) && !this.cleanup) {
      process.exit(1);
    }
  }

  // Generate a default value for missing translation keys
  generateDefaultValue(key) {
    return key
      .split('.')
      .pop() // Get the last part of the key
      .replace(/([A-Z])/g, ' $1') // Add space before capital letters
      .replace(/^./, (str) => str.toUpperCase()) // Capitalize first letter
      .trim()
      .replaceAll('_', ' ');
  }

  // Run the complete scan
  run() {
    console.log('Starting translation scan...\n');

    this.loadExistingTranslations();
    this.scanFiles();
    this.findMissingTranslations();
    this.generateReport();

    // Perform cleanup if requested
    if (this.cleanup) {
      this.cleanupUnusedTranslations();
    }
  }
}

// Parse command line arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const options = {};

  if (args.includes('--cleanup') || args.includes('-c')) {
    options.cleanup = true;
  }

  if (args.includes('--add-missing') || args.includes('-a')) {
    options.addMissing = true;
  }

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Translation Scanner

Usage: node scripts/check-translations.js [options]

Reads all JSON files from lang/locales/en-us/ (one namespace per file).

Options:
  --cleanup, -c    Remove unused translations from locale files
  --add-missing, -a  Add missing translation keys to the correct locale file (creates backups)
  --help, -h       Show this help message

Examples:
  node scripts/check-translations.js              # Scan and report only
  node scripts/check-translations.js --cleanup     # Scan and remove unused translations
  npm run check-translations -- --cleanup         # Via npm
`);
    process.exit(0);
  }

  return options;
}

// Check if glob package is available, try to install if not
try {
  require.resolve('glob');
} catch (_err) {
  console.error('[ERROR] "glob" package is required. Please install it with:');
  console.error('   npm install glob');
  console.error('   or yarn add glob');
  process.exit(1);
}

// Run the scanner
if (require.main === module) {
  const options = parseArgs();
  const scanner = new TranslationScanner(options);
  scanner.run();
}

module.exports = TranslationScanner;
