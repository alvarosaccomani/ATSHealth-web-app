const fs = require('fs');
const path = require('path');

let errors = [];

// 1. Check for forbidden .css files in src/app
function findCssFiles(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      findCssFiles(full);
    } else if (entry.isFile() && entry.name.endsWith('.css')) {
      errors.push('CSS file found: ' + full);
    }
  }
}
findCssFiles('src/app');

// 2. Check for backtracking relative imports to core or shared
function checkImports(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      checkImports(full);
    } else if (entry.isFile() && (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts'))) {
      const content = fs.readFileSync(full, 'utf8');
      const lines = content.split('\n');
      lines.forEach((line, idx) => {
        if (/from\s+['"][.]{2}\/.*(core|shared)/.test(line)) {
          errors.push('Forbidden relative import at ' + full + ':' + (idx + 1) + ': ' + line.trim());
        }
      });
    }
  }
}
checkImports('src/app');

// 3. Check interfaces structure (strictly 4 files in each entity directory under src/app/core/interfaces)
const interfacesDir = 'src/app/core/interfaces';
if (fs.existsSync(interfacesDir)) {
  const ifaceEntries = fs.readdirSync(interfacesDir, { withFileTypes: true });
  for (const entry of ifaceEntries) {
    if (entry.isDirectory() && entry.name !== 'common') {
      const files = fs.readdirSync(path.join(interfacesDir, entry.name));
      if (files.length !== 4) {
        errors.push('Interface entity ' + entry.name + ' does not have strictly 4 files (has ' + files.length + '): ' + files.join(', '));
      }
      if (!files.includes('index.ts')) {
        errors.push('Interface entity ' + entry.name + ' missing index.ts');
      }
    }
  }
}

// 4. Check layouts existence
const requiredLayouts = [
  'src/app/auth/auth-layout/auth-layout.component.ts',
  'src/app/admin/application/application-layout/application-layout.component.ts',
  'src/app/admin/user/user-layout/user-layout.component.ts'
];
if (fs.existsSync('src/app/public')) {
  requiredLayouts.push('src/app/public/public-layout/public-layout.component.ts');
}
for (const l of requiredLayouts) {
  if (!fs.existsSync(l)) {
    errors.push('Missing layout: ' + l);
  }
}

// 5. Check pipes strictly in shared/pipes
if (fs.existsSync('src/app/core/pipes')) {
  errors.push('Pipes found in core/: src/app/core/pipes must not exist!');
}

if (errors.length > 0) {
  console.error('\x1b[31m%s\x1b[0m', 'SCAFFOLDING VIOLATIONS (' + errors.length + '):');
  errors.forEach(e => console.error(' - ' + e));
  process.exit(1);
} else {
  console.log('\x1b[32m%s\x1b[0m', 'ALL AGENTS.MD SCAFFOLDING CHECKS PASSED (0 VIOLATIONS)');
  process.exit(0);
}
