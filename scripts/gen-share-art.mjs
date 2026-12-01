// 「画像で保存」に描き込む絵を、画像データ（data URI）にして src/shareArt.ts に書き出す。
// 配信版のアプリは、画面も絵も端末内のファイルから読むため、ファイルの絵を canvas に描くと書き出しを止められる。
// 神様・キャラクターの絵を差し替えたら、もう一度実行する：node scripts/gen-share-art.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const uri = name => 'data:image/webp;base64,' + readFileSync(join(root, 'assets/art', name + '.webp')).toString('base64');
// 並び順は src/art.ts の godArt・residentArt と同じ。
const gods = ['winter', 'spring', 'summer', 'autumn', 'origin'].map(name => 'god-' + name);
const residents = Array.from({ length: 16 }, (_, i) => 'resident-' + String(i + 1).padStart(2, '0'));
const list = (id, names) => `export const ${id}: string[] = [\n` + names.map(name => `  '${uri(name)}',\n`).join('') + '];\n';

writeFileSync(join(root, 'src/shareArt.ts'),
  '// 自動生成（scripts/gen-share-art.mjs）。手で書き換えない。\n' + list('shareGodArt', gods) + list('shareResidentArt', residents));
