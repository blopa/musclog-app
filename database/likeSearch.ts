import { type Model, Q, type Query } from '@nozbe/watermelondb';

export function splitSafeLikeChunks(term: string): string[] {
  return term.split(/[\\%_]+/).filter(Boolean);
}

// SQLite only folds ASCII in LIKE. Use the prefix through the first cased Unicode
// letter (in either case) to find candidates, then check the full text before paging.
export function nameSearch(column: string, term: string) {
  const chunks = splitSafeLikeChunks(term.trim().toLowerCase());
  if (!chunks.length) {
    return null;
  }

  let needsVerification = false;
  const contains = (text: string) => Q.where(column, Q.like(`%${text}%`));
  const conditions = chunks.map((chunk) => {
    let prefix = '';
    for (const letter of chunk) {
      if (letter.charCodeAt(0) > 127 && letter.toUpperCase() !== letter) {
        needsVerification = true;
        return Q.or(contains(prefix + letter), contains(prefix + letter.toUpperCase()));
      }

      prefix += letter;
    }

    return contains(chunk);
  });

  return {
    condition: conditions.length === 1 ? conditions[0] : Q.and(...conditions),
    needsVerification,
    matches(name: string) {
      const folded = name.toLowerCase();
      return chunks.every((chunk) => folded.includes(chunk));
    },
  };
}

function page<Row extends Model>(query: Query<Row>, limit: number, offset: number) {
  return query.extend(...(offset ? [Q.skip(offset)] : []), Q.take(limit)).fetch();
}

// Keep the database order and count only verified matches towards the requested offset.
export async function fetchSearchPage<Row extends Model>(
  query: Query<Row>,
  limit?: number,
  offset = 0,
  matches?: (row: Row) => boolean
): Promise<Row[]> {
  if (limit === undefined) {
    const rows = await query.fetch();
    return matches ? rows.filter(matches) : rows;
  }

  if (limit <= 0) {
    return [];
  }

  if (!matches) {
    return page(query, limit, offset);
  }

  const size = Math.max(100, limit);
  const result: Row[] = [];
  let skipped = 0;
  for (let start = 0; ; start += size) {
    const rows = await page(query, size, start);
    for (const row of rows) {
      if (!matches(row)) {
        continue;
      }

      if (skipped < offset) {
        skipped++;
        continue;
      }

      result.push(row);
      if (result.length === limit) {
        return result;
      }
    }

    if (rows.length < size) {
      return result;
    }
  }
}
