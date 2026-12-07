const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../beit-avraham-web/node_modules/typescript');

function load(env) {
  const context = {
    exports: {},
    process: { env },
    require(id) {
      if (id === 'server-only') return {};
      throw Error('Unexpected dependency: ' + id);
    }
  };
  const file = path.join(__dirname, '../beit-avraham-web/src/lib/supabaseServer.ts');
  const source = fs.readFileSync(file, 'utf8');
  vm.runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText, context);
  return context.exports.privateSupabaseEndpoint;
}

const endpoint = load({
  SCA_SUPABASE_URL: 'https://matrix.test/',
  SCA_SUPABASE_ANON_KEY: 'must-not-be-used',
  NEXT_PUBLIC_SUPABASE_URL: 'https://wrong-project.test',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'must-not-be-used'
});
assert.equal(endpoint(), null, 'Sin service role no debe usar credenciales públicas ni de otro proyecto.');

const configured = load({
  SCA_SUPABASE_URL: 'https://matrix.test/',
  SCA_SUPABASE_SERVICE_ROLE_KEY: 'private-key'
});
const privateTarget = configured();
assert.equal(privateTarget.url, 'https://matrix.test');
assert.equal(privateTarget.key, 'private-key');

const sql = fs.readFileSync(path.join(__dirname, '../database/beit_avraham_secure_api.sql'), 'utf8');
assert(sql.includes("kind in ('shiur','fuente','podcast','landing')"), 'RLS debe limitar el catálogo público.');
assert(!sql.includes('swarm_ledger from'), 'La migración no debe revocar el ledger de Matrix.');
assert(!sql.includes('revoke all on all sequences'), 'La migración no debe revocar secuencias compartidas.');
assert(!sql.includes('revoke execute on all functions'), 'La migración no debe revocar funciones compartidas.');

console.log('PASS: credencial privada sin fallback y SQL acotado, con catálogo público por RLS.');
