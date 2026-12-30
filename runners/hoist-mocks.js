'use strict';

const JEST_GLOBALS = '@jest/globals';

/**
 * Babel plugin that moves `jest.mock()` calls above the imports, as `babel-plugin-jest-hoist` does in
 * Jest. If a call uses a variable that Jest does not permit there, it stays in its place.
 */
function hoistMocks({ types: t }) {
  const hoistedNodes = new WeakSet();

  return {
    visitor: {
      Program(program) {
        for (const statement of program.get('body')) {
          const jestObject = findJestObject(statement);
          if (!jestObject) {
            continue;
          }
          if (jestObject.referencesImport(JEST_GLOBALS, 'jest')) {
            // The import is below the moved call
            const globals = t.callExpression(t.identifier('require'), [
              t.stringLiteral(JEST_GLOBALS),
            ]);
            jestObject.replaceWith(t.memberExpression(globals, t.identifier('jest')));
          }
          const variables = findVariables(statement);
          if (variables) {
            [statement.node, ...variables].forEach((node) => hoistedNodes.add(node));
          }
        }
      },
    },
    // The preset replaces the imports with `require` calls at the end of the traversal
    post({ ast: { program } }) {
      const hoisted = program.body.filter((node) => hoistedNodes.has(node));
      program.body = [
        ...hoisted.filter((node) => t.isVariableDeclaration(node)),
        ...hoisted.filter((node) => !t.isVariableDeclaration(node)),
        ...program.body.filter((node) => !hoistedNodes.has(node)),
      ];
    },
  };
}

/** Finds `jest` in a statement such as `jest.mock('a').mock('b', () => {})`. */
function findJestObject(statement) {
  let expression = statement.isExpressionStatement() ? statement.get('expression') : undefined;
  if (!expression?.isCallExpression()) {
    return undefined;
  }
  while (expression.isCallExpression()) {
    const callee = expression.get('callee');
    if (!callee.isMemberExpression() || !isMockCall(expression)) {
      return undefined;
    }
    expression = callee.get('object');
  }
  const isGlobal =
    expression.isIdentifier({ name: 'jest' }) && !expression.scope.hasBinding('jest');
  return isGlobal || expression.referencesImport(JEST_GLOBALS, 'jest') ? expression : undefined;
}

function isMockCall(call) {
  const { computed, property } = call.node.callee;
  const [request, factory] = call.get('arguments');
  return (
    !computed && property.name === 'mock' && (factory ? factory.isFunction() : request?.isLiteral())
  );
}

/** Finds the constants to move with the statement, or returns `undefined` if it must stay in its place. */
function findVariables(statement) {
  const variables = new Set();
  let canMove = true;
  statement.traverse({
    'FlowType|TSType': (type) => type.skip(),
    ReferencedIdentifier(identifier) {
      const { name } = identifier.node;
      const binding = identifier.scope.getBinding(name);
      if (
        binding?.scope !== statement.scope ||
        /^mock/i.test(name) ||
        identifier.referencesImport(JEST_GLOBALS, 'jest')
      ) {
        return;
      }
      if (isPureConstant(binding)) {
        variables.add(binding.path.parent);
      } else {
        canMove = false;
        identifier.stop();
      }
    },
  });
  return canMove ? variables : undefined;
}

function isPureConstant({ constant, path, scope }) {
  return (
    constant &&
    path.isVariableDeclarator() &&
    path.parentPath.parentPath.isProgram() &&
    path.parent.declarations.every(({ init }) => init && scope.isPure(init, true))
  );
}

module.exports = { hoistMocks };
