/** Calls `check(source, node)` for everything a file imports, however it does it: `import`, `export from`, `require` or a type. */
function onImport(check) {
  const visit = (node) => {
    if (typeof node?.value === 'string') {
      check(node.value, node);
    }
  };
  return {
    ImportDeclaration: (node) => visit(node.source),
    ImportExpression: (node) => visit(node.source),
    ExportAllDeclaration: (node) => visit(node.source),
    ExportNamedDeclaration: (node) => visit(node.source),
    TSImportType: (node) => visit(node.source),
    TSExternalModuleReference: (node) => visit(node.expression),
    CallExpression: (node) => {
      if (node.callee.name === 'require') {
        visit(node.arguments[0]);
      }
    },
  };
}

module.exports = { onImport };
