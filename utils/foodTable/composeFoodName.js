/** @param {string} name */
function splitDescriptors(name) {
  const parts = [''];
  let depth = 0;
  for (const char of name) {
    if (char === '(') {
      depth += 1;
    } else if (char === ')') {
      depth = Math.max(0, depth - 1);
    }

    if (char === ',' && depth === 0) {
      parts.push('');
    } else {
      parts[parts.length - 1] += char;
    }
  }

  return parts.map((part) => part.trim()).filter(Boolean);
}

// A segment keyed `head|descriptor` wins for the foods of that head: "white" is egg white after
// "Egg" and a colour everywhere else.
/**
 * @param {string} englishName
 * @param {Readonly<Record<string, string>>} segments
 */
function composeFoodName(englishName, segments) {
  const descriptors = splitDescriptors(englishName);

  return descriptors
    .map((descriptor) => segments[`${descriptors[0]}|${descriptor}`] ?? segments[descriptor])
    .join(', ');
}

module.exports = { composeFoodName, splitDescriptors };
