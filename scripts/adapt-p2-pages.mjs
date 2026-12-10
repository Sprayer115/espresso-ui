import { readFileSync, writeFileSync } from 'node:fs';

const path = process.argv[2] ?? 'site/p2/index.html';
const canonical = readFileSync(path, 'utf8');
const assetReferences = canonical.match(/(?:src|href)=["']\/p2\/assets\//g) ?? [];
if (assetReferences.length !== 2) {
  throw new Error('Expected exactly two canonical P2 asset references.');
}

const adapted = canonical.replace(
  /(src|href)=(["'])\/p2\//g,
  '$1=$2/espresso-ui/p2/',
);
if (/(?:src|href)=["']\/p2\//.test(adapted)) {
  throw new Error('Unadapted root-relative P2 reference remains.');
}
writeFileSync(path, adapted);
