import path from 'node:path';
import ts from 'typescript';

const NO_COMMENTS_RULE_ID = 'local/no-comments';
const DISABLE_REASON_RULE_ID = 'local/no-comments-disable-reason';
const DIRECTIVE_LABEL = /^([a-z]+(?:-[a-z]+)*)(?:\s|$)/u;
const DIRECTIVE_DESCRIPTION_SEPARATOR = /\s-{2,}\s/u;
const ESLINT_DIRECTIVE_LABELS = new Set([
  'eslint-disable',
  'eslint-enable',
  'eslint-disable-line',
  'eslint-disable-next-line',
]);
const LINE_COMMENT_ESLINT_DIRECTIVE_LABELS = new Set([
  'eslint-disable-line',
  'eslint-disable-next-line',
]);
const TS_DIRECTIVE = /^@ts-(?:expect-error|ignore)(?:\s|$)/u;
const TS_FILE_DIRECTIVE = /^@ts-(?:nocheck|check)(?:\s|$)/u;
const COVERAGE_DIRECTIVE = /^istanbul ignore (?:if|else|next|file)(?:\s|$)/u;
const GLOBALS_DIRECTIVE = /^globals?\s/u;
const TRIPLE_SLASH_REFERENCE =
  /^\/\s*<reference\s+(?:path|types|lib|no-default-lib)\s*=\s*(?:"[^"]*"|'[^']*')\s*\/>\s*$/u;

const SOURCE_LINK = /https?:\/\/\S/u;
const MAX_LINKED_COMMENT_LINES = 4;

const publicStartsByProgram = new WeakMap();

function parseEslintDirective(comment) {
  if (comment.type === 'Shebang') {
    return undefined;
  }

  const separator = DIRECTIVE_DESCRIPTION_SEPARATOR.exec(comment.value);
  const directivePart = (
    separator === null ? comment.value : comment.value.slice(0, separator.index)
  ).trim();
  const description =
    separator === null ? '' : comment.value.slice(separator.index + separator[0].length).trim();

  const labelMatch = DIRECTIVE_LABEL.exec(directivePart);
  if (labelMatch === null) {
    return undefined;
  }

  const label = labelMatch[1];
  if (!ESLINT_DIRECTIVE_LABELS.has(label)) {
    return undefined;
  }

  if (comment.type === 'Line' && !LINE_COMMENT_ESLINT_DIRECTIVE_LABELS.has(label)) {
    return undefined;
  }

  const ruleIds = directivePart
    .slice(label.length)
    .split(',')
    .map((ruleId) => ruleId.trim())
    .filter((ruleId) => ruleId !== '');

  return { label, ruleIds, description };
}

function isReasonlessDisableOfNoComments(comment) {
  const directive = parseEslintDirective(comment);
  if (directive === undefined || directive.label === 'eslint-enable') {
    return false;
  }

  if (directive.description !== '') {
    return false;
  }

  return (
    directive.ruleIds.length === 0 ||
    directive.ruleIds.some(
      (ruleId) => ruleId === NO_COMMENTS_RULE_ID || ruleId === DISABLE_REASON_RULE_ID,
    )
  );
}

function isBeforeFirstToken(comment, sourceCode) {
  const firstToken = sourceCode.ast.tokens[0];
  return firstToken === undefined || comment.range[1] <= firstToken.range[0];
}

function isTripleSlashReference(comment, sourceCode) {
  if (comment.type !== 'Line' || !TRIPLE_SLASH_REFERENCE.test(comment.value)) {
    return false;
  }

  return isBeforeFirstToken(comment, sourceCode);
}

function isToolDirective(comment, sourceCode) {
  if (parseEslintDirective(comment) !== undefined) {
    return true;
  }

  if (TS_DIRECTIVE.test(comment.value.trim())) {
    return true;
  }

  if (TS_FILE_DIRECTIVE.test(comment.value.trim()) && isBeforeFirstToken(comment, sourceCode)) {
    return true;
  }

  if (COVERAGE_DIRECTIVE.test(comment.value.trim())) {
    return true;
  }

  if (comment.type === 'Block' && GLOBALS_DIRECTIVE.test(comment.value.trim())) {
    return true;
  }

  return isTripleSlashReference(comment, sourceCode);
}

function isJsDoc(comment) {
  return comment.type === 'Block' && comment.value.startsWith('*') && comment.value !== '*';
}

function continuesLineComment(previous, comment, sourceCode) {
  return (
    previous?.type === 'Line' &&
    comment.type === 'Line' &&
    comment.loc.start.line === previous.loc.end.line + 1 &&
    sourceCode.getTokenBefore(comment)?.range[0] === sourceCode.getTokenBefore(previous)?.range[0]
  );
}

function groupComments(comments, sourceCode) {
  const groups = [];
  for (const comment of comments) {
    const currentGroup = groups.at(-1);
    if (continuesLineComment(currentGroup?.at(-1), comment, sourceCode)) {
      currentGroup.push(comment);
    } else {
      groups.push([comment]);
    }
  }

  return groups;
}

function isShortCommentWithSourceLink(group) {
  const lineCount = group.at(-1).loc.end.line - group[0].loc.start.line + 1;
  return (
    !isJsDoc(group[0]) &&
    lineCount <= MAX_LINKED_COMMENT_LINES &&
    group.some((comment) => SOURCE_LINK.test(comment.value))
  );
}

function addStart(startsByFile, node) {
  const fileName = node.getSourceFile().fileName;
  let starts = startsByFile.get(fileName);
  if (starts === undefined) {
    starts = new Set();
    startsByFile.set(fileName, starts);
  }

  starts.add(node.getStart());
}

function addSignatureMembers(startsByFile, signature) {
  for (const parameter of signature.parameters ?? []) {
    addTypeMembers(startsByFile, parameter.type);
  }
  addTypeMembers(startsByFile, signature.type);
}

function addTypeMembers(startsByFile, typeNode) {
  if (typeNode === undefined) {
    return;
  }

  if (ts.isTypeLiteralNode(typeNode)) {
    addMembers(startsByFile, typeNode.members);
  } else if (ts.isUnionTypeNode(typeNode) || ts.isIntersectionTypeNode(typeNode)) {
    for (const type of typeNode.types) {
      addTypeMembers(startsByFile, type);
    }
  } else if (
    ts.isParenthesizedTypeNode(typeNode) ||
    ts.isTypeOperatorNode(typeNode) ||
    ts.isNamedTupleMember(typeNode) ||
    ts.isOptionalTypeNode(typeNode) ||
    ts.isRestTypeNode(typeNode)
  ) {
    addTypeMembers(startsByFile, typeNode.type);
  } else if (ts.isArrayTypeNode(typeNode)) {
    addTypeMembers(startsByFile, typeNode.elementType);
  } else if (ts.isTupleTypeNode(typeNode)) {
    for (const element of typeNode.elements) {
      addTypeMembers(startsByFile, element);
    }
  } else if (ts.isTypeReferenceNode(typeNode)) {
    for (const typeArgument of typeNode.typeArguments ?? []) {
      addTypeMembers(startsByFile, typeArgument);
    }
  } else if (ts.isFunctionTypeNode(typeNode) || ts.isConstructorTypeNode(typeNode)) {
    addSignatureMembers(startsByFile, typeNode);
  }
}

function isNonPublicMember(member) {
  if (member.name !== undefined && ts.isPrivateIdentifier(member.name)) {
    return true;
  }

  return (
    ts.canHaveModifiers(member) &&
    (ts.getModifiers(member) ?? []).some(
      (modifier) =>
        modifier.kind === ts.SyntaxKind.PrivateKeyword ||
        modifier.kind === ts.SyntaxKind.ProtectedKeyword,
    )
  );
}

function addMembers(startsByFile, members) {
  for (const member of members) {
    if (isNonPublicMember(member)) {
      continue;
    }
    addStart(startsByFile, member);
    addSignatureMembers(startsByFile, member);
  }
}

function addPublicDeclaration(startsByFile, declaration) {
  if (ts.isSourceFile(declaration)) {
    return;
  }

  addStart(startsByFile, declaration);

  if (ts.isVariableDeclaration(declaration)) {
    addStart(startsByFile, declaration.parent.parent);
  } else if (ts.isClassLike(declaration) || ts.isInterfaceDeclaration(declaration)) {
    addMembers(startsByFile, declaration.members);
  } else if (ts.isTypeAliasDeclaration(declaration)) {
    addTypeMembers(startsByFile, declaration.type);
  } else if (ts.isFunctionLike(declaration)) {
    addSignatureMembers(startsByFile, declaration);
  }
}

function computePublicStarts(program, entryFile) {
  const startsByFile = new Map();
  const entrySourceFile = program.getSourceFile(entryFile);
  if (entrySourceFile === undefined) {
    return startsByFile;
  }

  for (const statement of entrySourceFile.statements) {
    if (ts.isExportDeclaration(statement) || ts.isExportAssignment(statement)) {
      addStart(startsByFile, statement);
    }
  }

  const checker = program.getTypeChecker();
  const moduleSymbol = checker.getSymbolAtLocation(entrySourceFile);
  if (moduleSymbol === undefined) {
    return startsByFile;
  }

  for (const exportedSymbol of checker.getExportsOfModule(moduleSymbol)) {
    const symbol =
      exportedSymbol.flags & ts.SymbolFlags.Alias
        ? checker.getAliasedSymbol(exportedSymbol)
        : exportedSymbol;

    for (const declaration of symbol.declarations ?? []) {
      addPublicDeclaration(startsByFile, declaration);
    }
  }

  return startsByFile;
}

function getPublicStarts(program, entryFile) {
  let byEntry = publicStartsByProgram.get(program);
  if (byEntry === undefined) {
    byEntry = new Map();
    publicStartsByProgram.set(program, byEntry);
  }

  let startsByFile = byEntry.get(entryFile);
  if (startsByFile === undefined) {
    startsByFile = computePublicStarts(program, entryFile);
    byEntry.set(entryFile, startsByFile);
  }

  return startsByFile;
}

function getPublicStartsInFile(context) {
  const { sourceCode } = context;
  const parserServices = sourceCode.parserServices;
  const program = parserServices?.program;
  if (program == null) {
    return new Set();
  }

  const tsSourceFile = parserServices.esTreeNodeToTSNodeMap?.get(sourceCode.ast);
  if (tsSourceFile === undefined) {
    return new Set();
  }

  const entries = context.options[0]?.entries ?? ['src/index.ts'];
  const publicStarts = new Set();
  for (const entry of entries) {
    const entryFile = path.resolve(context.cwd, entry);
    for (const start of getPublicStarts(program, entryFile).get(tsSourceFile.fileName) ?? []) {
      publicStarts.add(start);
    }
  }

  return publicStarts;
}

export const noCommentsRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow comments other than tool directives, JSDoc on the public API, and short comments with a source link.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          entries: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      comment: `Do not explain the code in a comment. Fix the code: use a clearer name, extract a function or constant, or add a test that shows the reason. For a fact about React Native, React, or Jest, add its source URL and use at most ${MAX_LINKED_COMMENT_LINES} lines. See contributing/code-style.md.`,
    },
  },

  create(context) {
    const { sourceCode } = context;

    return {
      Program() {
        let publicStarts;

        const comments = sourceCode
          .getAllComments()
          .filter((comment) => comment.type !== 'Shebang' && !isToolDirective(comment, sourceCode));

        for (const group of groupComments(comments, sourceCode)) {
          if (isShortCommentWithSourceLink(group)) {
            continue;
          }

          for (const comment of group) {
            if (isJsDoc(comment)) {
              publicStarts ??= getPublicStartsInFile(context);
              const nextToken = sourceCode.getTokenAfter(comment);
              if (nextToken !== null && publicStarts.has(nextToken.range[0])) {
                continue;
              }
            }

            context.report({ loc: comment.loc, messageId: 'comment' });
          }
        }
      },
    };
  },
};

export const noCommentsDisableReasonRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: `Require a \`-- <reason>\` on eslint-disable directives that disable ${NO_COMMENTS_RULE_ID}.`,
    },
    schema: [],
    messages: {
      missingReason: `Disabling ${NO_COMMENTS_RULE_ID} requires a reason: add \`-- <reason>\` to the directive.`,
    },
  },

  create(context) {
    const { sourceCode } = context;

    return {
      Program() {
        for (const comment of sourceCode.getAllComments()) {
          if (isReasonlessDisableOfNoComments(comment)) {
            context.report({ loc: comment.loc, messageId: 'missingReason' });
          }
        }
      },
    };
  },
};

export default {
  meta: { name: 'local' },
  rules: {
    'no-comments': noCommentsRule,
    'no-comments-disable-reason': noCommentsDisableReasonRule,
  },
};
