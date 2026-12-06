const BANNER = /^[\s*/]*[-=─*#~_]{3,}/;

const STEP_LABEL_VERBS =
  /^(add|apply|build|calculate|check|collect|count|create|detect|enhance|find|format|load|resolve|sum|traverse|try|update|validate)\b/i;
const STEP_LABEL_MAX_WORDS = 8;
const STEP_LABEL_REASON = /[,;:()—]|\b(because|so|but|since|when|unless|otherwise)\b/i;

const FILLER_WORDS = new Set([
  'a',
  'an',
  'the',
  'of',
  'for',
  'to',
  'in',
  'and',
  'or',
  'is',
  'are',
  'this',
  'that',
  'with',
  'from',
  'by',
  'on',
  'as',
  'be',
  'it',
  'its',
  'into',
]);
const RESTATING_MAX_WORDS = 8;

const stem = (word) => word.toLowerCase().replace(/s$/, '');

function nameTokens(name) {
  return new Set(
    name
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .split(/[^A-Za-z0-9]+/)
      .filter(Boolean)
      .map(stem),
  );
}

function significantWords(text) {
  return text
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word && !FILLER_WORDS.has(word.toLowerCase()))
    .map(stem);
}

function declaredName(node) {
  const declaration = node.type.startsWith('Export') ? node.declaration : node;
  if (!declaration) return null;
  if (declaration.id?.name) return declaration.id.name;
  if (declaration.type === 'VariableDeclaration')
    return declaration.declarations[0]?.id?.name ?? null;
  return null;
}

const noBannerComments = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      banner:
        'Delete this banner comment. Section headers rot and add nothing: split the module, or let named exports carry the structure.',
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const firstLine = comment.value.split('\n')[0] ?? '';
          if (BANNER.test(firstLine) || BANNER.test(comment.value.trim())) {
            context.report({ loc: comment.loc, messageId: 'banner' });
          }
        }
      },
    };
  },
};

const noStepLabelComments = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      stepLabel:
        'Delete this comment: it narrates the next line ("{{ text }}"). Name the value or extract a named function so the code says it; keep a comment only for a reason the code cannot show.',
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type !== 'Line') continue;
          const text = comment.value.trim();
          const words = text.split(/\s+/);
          if (
            STEP_LABEL_VERBS.test(text) &&
            words.length <= STEP_LABEL_MAX_WORDS &&
            !STEP_LABEL_REASON.test(text)
          ) {
            context.report({ loc: comment.loc, messageId: 'stepLabel', data: { text } });
          }
        }
      },
    };
  },
};

const noRestatingJsdoc = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      restating:
        'Delete this JSDoc: it only restates the name "{{ name }}". Document a constraint, unit, or side effect, or leave the declaration undocumented.',
    },
  },
  create(context) {
    const check = (node) => {
      const name = declaredName(node);
      if (!name) return;
      const comments = context.sourceCode.getCommentsBefore(node);
      const jsdoc = comments.at(-1);
      if (jsdoc?.type !== 'Block' || !jsdoc.value.startsWith('*')) return;
      const body = jsdoc.value
        .split('\n')
        .map((line) => line.replace(/^\s*\*?\s?/, '').trim())
        .filter(Boolean)
        .join(' ');
      if (body.includes('@') || body.length === 0) return;
      const words = significantWords(body);
      const known = nameTokens(name);
      const extra = words.filter((word) => !known.has(word));
      if (words.length <= RESTATING_MAX_WORDS && extra.length <= 1) {
        context.report({ loc: jsdoc.loc, messageId: 'restating', data: { name } });
      }
    };
    return {
      FunctionDeclaration: check,
      ClassDeclaration: check,
      TSInterfaceDeclaration: check,
      TSTypeAliasDeclaration: check,
      TSEnumDeclaration: check,
      VariableDeclaration: check,
      ExportNamedDeclaration: check,
    };
  },
};

export default {
  meta: { name: 'dbt-tools-comments' },
  rules: {
    'no-banner-comments': noBannerComments,
    'no-step-label-comments': noStepLabelComments,
    'no-restating-jsdoc': noRestatingJsdoc,
  },
};
