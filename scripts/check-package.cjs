const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');

const project = resolve(__dirname, '..');
const consumer = mkdtempSync(join(tmpdir(), 'tu-ruc-js-consumer-'));
// npm run supplies the CLI path; reuse it with the Node version under test.
const npmCli = process.env.npm_execpath;

try {
  const [archive] = JSON.parse(
    execFileSync(process.execPath, [npmCli, 'pack', '--json', '--pack-destination', consumer], {
      cwd: project,
      encoding: 'utf8',
    }),
  );
  assert.ok(archive.files.some((file) => file.path === 'src/index.js'));
  assert.ok(archive.files.some((file) => file.path === 'src/index.d.ts'));
  assert.ok(
    archive.files.every(
      (file) =>
        file.path.startsWith('src/') ||
        ['package.json', 'README.md', 'CHANGELOG.md'].includes(file.path),
    ),
  );

  writeFileSync(join(consumer, 'package.json'), JSON.stringify({ private: true }));
  execFileSync(
    process.execPath,
    [
      npmCli,
      'install',
      '--ignore-scripts',
      '--omit=dev',
      '--no-audit',
      '--no-fund',
      join(consumer, archive.filename),
    ],
    { cwd: consumer, stdio: 'inherit' },
  );
  execFileSync(
    process.execPath,
    [
      '-e',
      `
    const assert = require('node:assert/strict');
    const client = require('tu-ruc-js-client');
    assert.equal(typeof client.getContribuyenteBySearch, 'function');
    assert.equal(typeof client.getContribuyenteByRucOrCI, 'function');
    assert.deepEqual(require('tu-ruc-js-client/package.json').dependencies || {}, {});
    console.log('Paquete instalado y API CommonJS disponible en ' + process.version);
  `,
    ],
    { cwd: consumer, stdio: 'inherit' },
  );
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
    import assert from 'node:assert/strict';
    import client, { getContribuyenteBySearch, getContribuyenteByRucOrCI } from 'tu-ruc-js-client';
    assert.equal(client.getContribuyenteBySearch, getContribuyenteBySearch);
    assert.equal(client.getContribuyenteByRucOrCI, getContribuyenteByRucOrCI);
    globalThis.fetch = async () => Response.json({data: {contribuyentes: [
      {doc: 42, razonSocial: 'EJEMPLO', dv: 1, ruc: '42-1'}
    ]}});
    assert.equal((await getContribuyenteBySearch('ejemplo'))[0].ruc, '42-1');
    console.log('Paquete instalado y API ESM disponible en ' + process.version);
  `,
    ],
    { cwd: consumer, stdio: 'inherit' },
  );
  writeFileSync(
    join(consumer, 'consumer.mts'),
    `
    import client, {getContribuyenteBySearch, type Contribuyente} from 'tu-ruc-js-client';
    async function check() {
      const rows: Contribuyente[] = await getContribuyenteBySearch('ejemplo', 1);
      const ruc: string = rows[0].ruc;
      const doc: number = (await client.getContribuyenteByRucOrCI(ruc)).doc;
      // @ts-expect-error el término debe ser una cadena
      await getContribuyenteBySearch(42);
      // @ts-expect-error el offset debe ser numérico
      await getContribuyenteBySearch('ejemplo', '1');
      return doc;
    }
    `,
  );
  writeFileSync(
    join(consumer, 'consumer.cts'),
    `
    import client = require('tu-ruc-js-client');
    async function check() {
      const result: client.Contribuyente = await client.getContribuyenteByRucOrCI('42-1');
      const razon: string = result.razonSocial;
      // @ts-expect-error el documento debe ser una cadena
      await client.getContribuyenteByRucOrCI(42);
      return razon;
    }
    `,
  );
  execFileSync(
    process.execPath,
    [
      require.resolve('typescript/bin/tsc'),
      '--strict',
      '--noEmit',
      '--module',
      'NodeNext',
      '--target',
      'ES2022',
      'consumer.mts',
      'consumer.cts',
    ],
    { cwd: consumer, stdio: 'inherit' },
  );
  console.log('Paquete instalado: TypeScript reconoce tipos en consumidores ESM y CommonJS.');
} finally {
  rmSync(consumer, { recursive: true });
}
