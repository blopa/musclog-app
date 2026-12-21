import {
  isWhatsNewSettingValue,
  WHATS_NEW_ACTIONS,
  WHATS_NEW_CONDITIONS,
  WHATS_NEW_ICONS,
  WHATS_NEW_POSES,
  WHATS_NEW_SETTING_CATALOG,
  WHATS_NEW_SETTINGS,
  WHATS_NEW_THEMES,
  type WhatsNewAction,
  type WhatsNewCondition,
  type WhatsNewIconName,
  type WhatsNewPoseName,
  type WhatsNewSetting,
  type WhatsNewTheme,
} from './catalog';
import { compareVersions, parseVersion } from './version';

export type WhatsNewKey = `whatsNew.${string}`;
type Copy = { descriptionKey?: WhatsNewKey; icon?: WhatsNewIconName };
type BlockBase = { id: string; supersededIn?: string };
export type WhatsNewOption = Copy & { value: string; labelKey: WhatsNewKey };
export type WhatsNewFeature = Copy & {
  id: string;
  icon: WhatsNewIconName;
  labelKey: WhatsNewKey;
  action?: WhatsNewAction;
};
export type WhatsNewPhrase = {
  id: string;
  icon: WhatsNewIconName;
  pose: WhatsNewPoseName;
  sayKey: WhatsNewKey;
  labelKey: WhatsNewKey;
  descriptionKey: WhatsNewKey;
};
export type WhatsNewStep = {
  id: string;
  icon: WhatsNewIconName;
  labelKey: WhatsNewKey;
  descriptionKey: WhatsNewKey;
  highlight?: boolean;
};
export type WhatsNewPromise = { id: string; icon: WhatsNewIconName; labelKey: WhatsNewKey };
export type WhatsNewHeroCopy = {
  titleKey: WhatsNewKey;
  descriptionKey?: WhatsNewKey;
  pose?: WhatsNewPoseName;
  icon?: WhatsNewIconName;
  items?: WhatsNewPromise[];
};

export type WhatsNewBlock = BlockBase &
  (
    | (Copy & {
        type: 'info';
        titleKey: WhatsNewKey;
        pose?: WhatsNewPoseName;
        preview?: 'foodQuickActions';
      })
    | {
        type: 'theme';
        themeId: WhatsNewTheme;
        titleKey: WhatsNewKey;
        descriptionKey: WhatsNewKey;
        toggleLabelKey: WhatsNewKey;
        pose?: WhatsNewPoseName;
      }
    | (WhatsNewHeroCopy & {
        type: 'hero';
        descriptionKey: WhatsNewKey;
        items: WhatsNewPromise[];
      })
    | (Omit<Copy, 'icon'> & {
        type: 'choice';
        setting: WhatsNewSetting;
        titleKey: WhatsNewKey;
        options?: WhatsNewOption[];
      })
    | { type: 'featureList'; titleKey?: WhatsNewKey; items: WhatsNewFeature[] }
    | {
        type: 'phrases';
        titleKey: WhatsNewKey;
        descriptionKey: WhatsNewKey;
        items: WhatsNewPhrase[];
      }
    | { type: 'steps'; titleKey: WhatsNewKey; descriptionKey: WhatsNewKey; items: WhatsNewStep[] }
    | (Copy & {
        type: 'action';
        action: WhatsNewAction;
        labelKey: WhatsNewKey;
        primary?: boolean;
      })
  );
export type WhatsNewPage = BlockBase & { blocks: WhatsNewBlock[]; requires?: WhatsNewCondition };
export type WhatsNewIntroCopy = WhatsNewHeroCopy & { requires?: WhatsNewCondition };
export type WhatsNewRelease = {
  version: string;
  pages: WhatsNewPage[];
  intro?: WhatsNewIntroCopy;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isKey = (value: unknown): value is WhatsNewKey =>
  typeof value === 'string' && /^whatsNew\.[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*$/.test(value);
const contains = (values: readonly string[], value: unknown) =>
  typeof value === 'string' && values.includes(value);

export function parseWhatsNewRelease(
  raw: unknown,
  fileName: string
): {
  release: WhatsNewRelease | null;
  issues: string[];
} {
  const issues: string[] = [];
  const issue = (path: string, reason: string) => {
    issues.push(`${path}: ${reason}`);
  };

  if (
    !isObject(raw) ||
    !parseVersion(raw.version) ||
    raw.version !== fileName.replace(/\.json$/, '')
  ) {
    return { release: null, issues: [`${fileName}: invalid or mismatched version`] };
  }

  const version = raw.version as string;
  const properties = (obj: Record<string, unknown>, allowed: string[], path: string) => {
    Object.keys(obj)
      .filter((key) => !allowed.includes(key))
      .forEach((key) => issue(path, `unknown property ${key}`));
  };

  const base = (obj: Record<string, unknown>, ids: Set<string>, path: string): boolean => {
    if (typeof obj.id !== 'string' || !obj.id.trim() || ids.has(obj.id)) {
      issue(path, 'invalid or duplicate id');
      return false;
    }

    ids.add(obj.id);
    if (
      obj.supersededIn !== undefined &&
      (!parseVersion(obj.supersededIn) || compareVersions(obj.supersededIn as string, version) <= 0)
    ) {
      issue(path, 'supersededIn must be a later release version');
      return false;
    }

    return true;
  };

  const copy = (obj: Record<string, unknown>, required: string[], path: string): boolean => {
    for (const key of ['titleKey', 'descriptionKey', 'labelKey']) {
      if ((required.includes(key) || obj[key] !== undefined) && !isKey(obj[key])) {
        issue(path, `invalid ${key}`);
        return false;
      }
    }

    if (obj.icon !== undefined && !contains(WHATS_NEW_ICONS, obj.icon)) {
      issue(path, 'unknown icon');
      return false;
    }

    return true;
  };

  const parseItems = (
    value: unknown,
    allowed: string[],
    required: string[],
    path: string,
    extra: (item: Record<string, unknown>, itemPath: string) => boolean
  ): Record<string, unknown>[] | null => {
    if (!Array.isArray(value)) {
      issue(path, 'invalid items');
      return null;
    }

    const itemIds = new Set<string>();
    const items = value.filter((item, index): item is Record<string, unknown> => {
      const itemPath = `${path}.items[${index}]`;
      if (!isObject(item)) {
        issue(itemPath, 'invalid item');
        return false;
      }

      properties(item, allowed, itemPath);
      if (!base(item, itemIds, itemPath) || !copy(item, required, itemPath)) {
        return false;
      }

      if (!contains(WHATS_NEW_ICONS, item.icon)) {
        issue(itemPath, 'missing or unknown icon');
        return false;
      }

      return extra(item, itemPath);
    });
    if (!items.length) {
      issue(path, 'empty item list');
      return null;
    }

    return items;
  };

  const parseBlock = (value: unknown, ids: Set<string>, path: string): WhatsNewBlock | null => {
    if (!isObject(value)) {
      issue(path, 'invalid block');
      return null;
    }

    if (!base(value, ids, path)) {
      return null;
    }

    const common = ['id', 'type', 'supersededIn'];
    switch (value.type) {
      case 'info':
        properties(
          value,
          [...common, 'icon', 'pose', 'titleKey', 'descriptionKey', 'preview'],
          path
        );
        if (value.preview !== undefined && value.preview !== 'foodQuickActions') {
          issue(path, 'unknown preview');
          return null;
        }

        if (value.pose !== undefined && !contains(WHATS_NEW_POSES, value.pose)) {
          issue(path, 'unknown pose');
          return null;
        }

        if (!copy(value, ['titleKey'], path)) {
          return null;
        }

        break;
      case 'theme':
        properties(
          value,
          [...common, 'themeId', 'titleKey', 'descriptionKey', 'toggleLabelKey', 'pose'],
          path
        );
        if (!contains(WHATS_NEW_THEMES, value.themeId)) {
          issue(path, 'unknown theme');
          return null;
        }

        if (value.pose !== undefined && !contains(WHATS_NEW_POSES, value.pose)) {
          issue(path, 'unknown pose');
          return null;
        }

        if (!copy(value, ['titleKey', 'descriptionKey'], path)) {
          return null;
        }

        if (!isKey(value.toggleLabelKey)) {
          issue(path, 'invalid toggleLabelKey');
          return null;
        }

        break;
      case 'hero': {
        properties(value, [...common, 'icon', 'pose', 'titleKey', 'descriptionKey', 'items'], path);
        if (value.pose !== undefined && !contains(WHATS_NEW_POSES, value.pose)) {
          issue(path, 'unknown pose');
          return null;
        }

        if (!copy(value, ['titleKey', 'descriptionKey'], path)) {
          return null;
        }

        const items = parseItems(
          value.items,
          ['id', 'icon', 'labelKey'],
          ['labelKey'],
          path,
          () => true
        );

        return items ? ({ ...value, items } as WhatsNewBlock) : null;
      }

      case 'choice': {
        properties(value, [...common, 'setting', 'titleKey', 'descriptionKey', 'options'], path);
        if (!copy(value, ['titleKey'], path)) {
          return null;
        }

        if (!contains(WHATS_NEW_SETTINGS, value.setting)) {
          issue(path, 'unknown setting');
          return null;
        }

        const setting = value.setting as WhatsNewSetting;
        if (WHATS_NEW_SETTING_CATALOG[setting].kind === 'enum') {
          if (!Array.isArray(value.options) || value.options.length < 2) {
            issue(path, 'at least two options required');
            return null;
          }

          const seen = new Set<unknown>();
          for (const option of value.options) {
            if (!isObject(option)) {
              issue(path, 'invalid option');
              return null;
            }

            properties(option, ['value', 'labelKey', 'descriptionKey', 'icon'], path);
            if (!copy(option, ['labelKey'], path)) {
              return null;
            }

            if (!isWhatsNewSettingValue(setting, option.value) || seen.has(option.value)) {
              issue(path, 'invalid or duplicate option value');
              return null;
            }

            seen.add(option.value);
          }
        } else if (value.options !== undefined) {
          issue(path, 'options not allowed');
          return null;
        }

        break;
      }

      case 'featureList': {
        properties(value, [...common, 'titleKey', 'items'], path);
        if (!copy(value, [], path)) {
          return null;
        }

        const items = parseItems(
          value.items,
          ['id', 'icon', 'labelKey', 'descriptionKey', 'action'],
          ['labelKey'],
          path,
          (item, itemPath) => {
            if (item.action !== undefined && !contains(WHATS_NEW_ACTIONS, item.action)) {
              issue(itemPath, 'unknown action');
              return false;
            }

            return true;
          }
        );

        return items ? ({ ...value, items } as WhatsNewBlock) : null;
      }

      case 'phrases': {
        properties(value, [...common, 'titleKey', 'descriptionKey', 'items'], path);
        if (!copy(value, ['titleKey', 'descriptionKey'], path)) {
          return null;
        }

        const items = parseItems(
          value.items,
          ['id', 'icon', 'pose', 'sayKey', 'labelKey', 'descriptionKey'],
          ['labelKey', 'descriptionKey'],
          path,
          (item, itemPath) => {
            if (!isKey(item.sayKey)) {
              issue(itemPath, 'invalid sayKey');
              return false;
            }

            if (!contains(WHATS_NEW_POSES, item.pose)) {
              issue(itemPath, 'missing or unknown pose');
              return false;
            }

            return true;
          }
        );

        return items ? ({ ...value, items } as WhatsNewBlock) : null;
      }

      case 'steps': {
        properties(value, [...common, 'titleKey', 'descriptionKey', 'items'], path);
        if (!copy(value, ['titleKey', 'descriptionKey'], path)) {
          return null;
        }

        const items = parseItems(
          value.items,
          ['id', 'icon', 'labelKey', 'descriptionKey', 'highlight'],
          ['labelKey', 'descriptionKey'],
          path,
          (item, itemPath) => {
            if (item.highlight !== undefined && typeof item.highlight !== 'boolean') {
              issue(itemPath, 'highlight must be a boolean');
              return false;
            }

            return true;
          }
        );

        return items ? ({ ...value, items } as WhatsNewBlock) : null;
      }

      case 'action':
        properties(
          value,
          [...common, 'action', 'icon', 'labelKey', 'descriptionKey', 'primary'],
          path
        );
        if (!copy(value, ['labelKey'], path)) {
          return null;
        }

        if (value.primary !== undefined && typeof value.primary !== 'boolean') {
          issue(path, 'primary must be a boolean');
          return null;
        }

        if (!contains(WHATS_NEW_ACTIONS, value.action)) {
          issue(path, 'unknown action');
          return null;
        }

        break;
      default:
        issue(path, 'unknown block type');
        return null;
    }

    return value as WhatsNewBlock;
  };

  const parseIntro = (value: unknown, path: string): WhatsNewIntroCopy | undefined => {
    if (!isObject(value)) {
      issue(path, 'invalid intro');
      return undefined;
    }

    properties(value, ['titleKey', 'descriptionKey', 'pose', 'icon', 'requires', 'items'], path);
    if (!copy(value, ['titleKey'], path)) {
      return undefined;
    }

    if (value.pose !== undefined && !contains(WHATS_NEW_POSES, value.pose)) {
      issue(path, 'unknown pose');
      return undefined;
    }

    if (value.requires !== undefined && !contains(WHATS_NEW_CONDITIONS, value.requires)) {
      issue(path, 'unknown requires condition');
      return undefined;
    }

    let items: WhatsNewIntroCopy['items'];
    if (value.items !== undefined) {
      if (!Array.isArray(value.items)) {
        issue(path, 'invalid items');
        return undefined;
      }

      const itemIds = new Set<string>();
      items = value.items.filter(
        (item, index): item is NonNullable<WhatsNewIntroCopy['items']>[number] => {
          const itemPath = `${path}.items[${index}]`;
          if (!isObject(item)) {
            issue(itemPath, 'invalid item');
            return false;
          }

          properties(item, ['id', 'icon', 'labelKey'], itemPath);
          if (typeof item.id !== 'string' || !item.id.trim() || itemIds.has(item.id)) {
            issue(itemPath, 'invalid or duplicate id');
            return false;
          }

          itemIds.add(item.id);
          if (!isKey(item.labelKey)) {
            issue(itemPath, 'invalid labelKey');
            return false;
          }

          if (!contains(WHATS_NEW_ICONS, item.icon)) {
            issue(itemPath, 'missing or unknown icon');
            return false;
          }

          return true;
        }
      );
    }

    return {
      titleKey: value.titleKey as WhatsNewKey,
      ...(value.descriptionKey ? { descriptionKey: value.descriptionKey as WhatsNewKey } : {}),
      ...(value.pose ? { pose: value.pose as WhatsNewPoseName } : {}),
      ...(value.icon ? { icon: value.icon as WhatsNewIconName } : {}),
      ...(value.requires ? { requires: value.requires as WhatsNewCondition } : {}),
      ...(items?.length ? { items } : {}),
    };
  };

  properties(raw, ['version', 'pages', 'intro'], fileName);
  const intro = raw.intro === undefined ? undefined : parseIntro(raw.intro, `${fileName}.intro`);

  const pages: WhatsNewPage[] = [];
  const pageIds = new Set<string>();
  if (!Array.isArray(raw.pages)) {
    issue(fileName, 'invalid pages');
  } else {
    raw.pages.forEach((page, index) => {
      const path = `${fileName}.pages[${index}]`;
      if (!isObject(page)) {
        issue(path, 'invalid page');
        return;
      }

      properties(page, ['id', 'blocks', 'supersededIn', 'requires'], path);
      if (!base(page, pageIds, path)) {
        return;
      }

      if (page.requires !== undefined && !contains(WHATS_NEW_CONDITIONS, page.requires)) {
        issue(path, 'unknown requires condition');
        return;
      }

      if (!Array.isArray(page.blocks)) {
        issue(path, 'invalid blocks');
        return;
      }

      const ids = new Set<string>();
      const blocks = page.blocks
        .map((block, i) => parseBlock(block, ids, `${path}.blocks[${i}]`))
        .filter((block): block is WhatsNewBlock => block !== null);
      if (!blocks.length) {
        issue(path, 'empty page');
        return;
      }

      pages.push({
        id: page.id as string,
        blocks,
        ...(page.supersededIn ? { supersededIn: page.supersededIn as string } : {}),
        ...(page.requires ? { requires: page.requires as WhatsNewCondition } : {}),
      });
    });
  }

  if (!pages.length) {
    issue(fileName, 'empty release');
  }

  return { release: { version, pages, ...(intro ? { intro } : {}) }, issues };
}
