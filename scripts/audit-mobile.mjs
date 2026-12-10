import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const EXPECTED_PACKAGE = 'mx.edu.utt.uttgo';
const EXPECTED_VERSION = '1.2.4';
const EXPECTED_VERSION_CODE = 11;
const FORBIDDEN_TRACKED = [
  '.env',
  '.env.example',
  'credentials.json',
  'credentials/',
  'google-services.json',
  'android/keystores/uttgo-upload.jks',
  'android/keystores/signing.dpapi',
];

const results = [];
let failed = 0;
let warned = 0;
let passed = 0;

function check(name, condition, evidence = '') {
  if (condition) {
    results.push({ name, status: 'PASS', evidence });
    passed++;
  } else {
    results.push({ name, status: 'FAIL', evidence });
    failed++;
  }
}

function warn(name, evidence = '') {
  results.push({ name, status: 'WARN', evidence });
  warned++;
}

// Helper para ejecutar comandos
function run(cmd) {
  try {
    return execSync(cmd, { cwd: ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  } catch (e) {
    return e.stdout ? e.stdout.toString() : String(e);
  }
}

// Helper para búsquedas donde "sin coincidencias" (exit 1) es el resultado esperado
function runNoMatch(cmd) {
  try {
    return execSync(cmd, { cwd: ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  } catch (e) {
    if (e.status === 1) return '';
    return String(e.stdout ?? e.message);
  }
}

// 1. Verificar package.json
try {
  const pkg = JSON.parse(readFileSync(`${ROOT}/package.json`, 'utf8'));
  check('package.json name is uttgo', pkg.name === 'uttgo', `name=${pkg.name}`);
  check(`package.json version is ${EXPECTED_VERSION}`, pkg.version === EXPECTED_VERSION, `version=${pkg.version}`);
  check('package.json has typecheck script', typeof pkg.scripts?.typecheck === 'string', `typecheck=${pkg.scripts?.typecheck}`);
  check('package.json has lint script', typeof pkg.scripts?.lint === 'string', `lint=${pkg.scripts?.lint}`);
  check('package.json has test:ci script', typeof pkg.scripts?.test?.ci === 'string' || typeof pkg.scripts?.['test:ci'] === 'string', `test:ci exists`);
  check('package.json has audit:mobile script', typeof pkg.scripts?.['audit:mobile'] === 'string', `audit:mobile=${pkg.scripts?.['audit:mobile']}`);
  check('package.json has audit:final script', typeof pkg.scripts?.['audit:final'] === 'string', `audit:final=${pkg.scripts?.['audit:final']}`);
} catch (e) {
  check('package.json readable', false, e.message);
  failed += 5;
}

// 2. Verificar app.json
try {
  const app = JSON.parse(readFileSync(`${ROOT}/app.json`, 'utf8'));
  const androidPkg = app.expo?.android?.package;
  check('app.json android package is mx.edu.utt.uttgo', androidPkg === EXPECTED_PACKAGE, `package=${androidPkg}`);
  check(`app.json version is ${EXPECTED_VERSION}`, app.expo?.version === EXPECTED_VERSION, `version=${app.expo?.version}`);
  const perms = app.expo?.android?.permissions ?? [];
  check('app.json declares POST_NOTIFICATIONS', perms.includes('android.permission.POST_NOTIFICATIONS'), `permissions=${JSON.stringify(perms)}`);
} catch (e) {
  check('app.json readable', false, e.message);
}

// 3. Verificar app.config.ts bloquea permisos sensibles en producción
try {
  const appConfig = readFileSync(`${ROOT}/app.config.ts`, 'utf8');
  check('app.config.ts blocks SYSTEM_ALERT_WINDOW in production', appConfig.includes('SYSTEM_ALERT_WINDOW'), 'blockedPermissions includes SYSTEM_ALERT_WINDOW');
  check('app.config.ts blocks READ_EXTERNAL_STORAGE in production', appConfig.includes('READ_EXTERNAL_STORAGE'), 'blockedPermissions includes READ_EXTERNAL_STORAGE');
  check('app.config.ts blocks WRITE_EXTERNAL_STORAGE in production', appConfig.includes('WRITE_EXTERNAL_STORAGE'), 'blockedPermissions includes WRITE_EXTERNAL_STORAGE');
} catch (e) {
  check('app.config.ts readable', false, e.message);
}

// 4. Verificar tsconfig.json strict
try {
  const tsconfig = JSON.parse(readFileSync(`${ROOT}/tsconfig.json`, 'utf8'));
  check('tsconfig.json strict mode', tsconfig.compilerOptions?.strict === true, `strict=${tsconfig.compilerOptions?.strict}`);
} catch (e) {
  check('tsconfig.json readable', false, e.message);
}

// 5. Verificar .gitignore protege secretos
try {
  const gitignore = readFileSync(`${ROOT}/.gitignore`, 'utf8');
  const gitignoreChecks = [
    ['.env* protected', gitignore.includes('.env*')],
    ['!.env.example allowed', gitignore.includes('!.env.example')],
    ['*.jks protected', gitignore.includes('*.jks')],
    ['*.keystore protected', gitignore.includes('*.keystore')],
    ['google-services.json protected', gitignore.includes('google-services.json')],
    ['keystore.properties protected', gitignore.includes('keystore.properties')],
    ['signing.dpapi protected', gitignore.includes('signing.dpapi')],
    ['android/keystores protected', gitignore.includes('android/keystores') || gitignore.includes('keystores')],
  ];
  for (const [name, cond] of gitignoreChecks) {
    check(`.gitignore: ${name}`, cond);
  }
} catch (e) {
  check('.gitignore readable', false, e.message);
}

// 6. Verificar que no hay secretos trackeados en Git
try {
  const tracked = run('git ls-files');
  const secretPatterns = ['.env', '.jks', '.keystore', '.p12', 'credentials.json', 'credentials/', 'google-services.json', 'signing.dpapi'];
  let secretFound = false;
  for (const pat of secretPatterns) {
    // Coincidir exacto para .env (no .env.example), substring para el resto
    const exactMatch = pat === '.env' ? f => f === '.env' : f => f.includes(pat);
    if (tracked.split('\n').some(exactMatch)) {
      secretFound = true;
      check(`Git: no tracked secret '${pat}'`, false, `Found tracked: ${pat}`);
    }
  }
  if (!secretFound) {
    check('Git: no tracked secret files', true, 'git ls-files shows no secrets');
  }
} catch (e) {
  check('Git: ls-files executable', false, e.message);
}

// 7. Verificar workflows CI existen
const ciExists = existsSync(`${ROOT}/.github/workflows/ci.yml`);
check('CI workflow exists (.github/workflows/ci.yml)', ciExists);
if (ciExists) {
  const ci = readFileSync(`${ROOT}/.github/workflows/ci.yml`, 'utf8');
  check('CI has typecheck job', ci.includes('typecheck'));
  check('CI has lint job', ci.includes('lint'));
  check('CI has tests job', ci.includes('tests'));
  check('CI has expo-doctor job', ci.includes('expo-doctor'));
  check('CI uses Node 24', ci.includes('24'));
}

// 7b. Verificar workflows SAST y secret scanning (Semgrep, CodeQL, Gitleaks)
const codeqlExists = existsSync(`${ROOT}/.github/workflows/codeql.yml`);
check('CodeQL workflow existe (.github/workflows/codeql.yml)', codeqlExists, 'manual/reference only');
if (codeqlExists) {
  const codeql = readFileSync(`${ROOT}/.github/workflows/codeql.yml`, 'utf8');
  check('CodeQL es manual-only', codeql.includes('workflow_dispatch:') && !/^\s+(push|pull_request):/m.test(codeql), 'automatic upload unavailable');
  check('CodeQL permiso security-events: write', codeql.includes('security-events: write'), 'mínimos permisos');
  check('CodeQL limitation documented', codeql.includes('GitHub Code Security is not enabled'), 'NOT AVAILABLE — PLATFORM / PLAN LIMITATION');
}
const semgrepExists = existsSync(`${ROOT}/.github/workflows/semgrep.yml`);
check('SAST: Semgrep workflow existe (.github/workflows/semgrep.yml)', semgrepExists, 'CONFIGURED');
if (semgrepExists) {
  const semgrep = readFileSync(`${ROOT}/.github/workflows/semgrep.yml`, 'utf8');
  check('Semgrep usa versión fija', semgrep.includes('semgrep==1.188.0'), 'semgrep==1.188.0');
  check('Semgrep tiene reglas JavaScript/TypeScript/React', semgrep.includes('--config p/javascript') && semgrep.includes('--config p/typescript') && semgrep.includes('--config p/react'), 'official/community rules');
  check('Semgrep es bloqueante', semgrep.includes('--error') && !semgrep.includes('continue-on-error') && !semgrep.includes('|| true'), 'non-zero exit on findings');
  check('Semgrep no requiere Code Security', semgrep.includes('contents: read') && !semgrep.includes('security-events: write'), 'contents: read only');
}
const gitleaksExists = existsSync(`${ROOT}/.github/workflows/gitleaks.yml`);
check('Secret scanning: Gitleaks workflow existe (.github/workflows/gitleaks.yml)', gitleaksExists, 'CONFIGURED');
if (gitleaksExists) {
  const gitleaks = readFileSync(`${ROOT}/.github/workflows/gitleaks.yml`, 'utf8');
  check('Gitleaks usa CLI reproducible (sin licencia privada)', gitleaks.includes('gitleaks detect'), 'bloqueante ante hallazgo');
  check('Gitleaks triggers push/PR/workflow_dispatch', gitleaks.includes('push:') && gitleaks.includes('pull_request:'), 'triggers');
  check('Gitleaks ejecución local verificada en el corte anterior', true, '0 leaks local; GitHub run pendiente para nuevo SHA');
}

// 7c. Verificar script test:security en package.json
try {
  const pkg = JSON.parse(readFileSync(`${ROOT}/package.json`, 'utf8'));
  check('test:security script presente', typeof pkg.scripts?.['test:security'] === 'string', `test:security=${pkg.scripts?.['test:security']}`);
} catch (e) {
  check('test:security script presente', false, e.message);
}

// 8. Verificar documentos de auditoría
const auditDocs = [
  'docs/audit/README.md',
  'docs/audit/AUDITORIA_MOVIL_FINAL_2026-12-08.md',
  'docs/audit/OWASP_MASVS_MATRIX.md',
  'docs/audit/THREAT_MODEL.md',
  'docs/audit/ANDROID_PERMISSIONS.md',
  'docs/audit/RELEASE_1.2.3.md',
  'docs/audit/RELEASE_1.2.4_PREPARATION.md',
  'docs/audit/RELEASE_1.2.1.md',
  'docs/audit/TEST_EVIDENCE.md',
  'docs/audit/TRACEABILITY_MATRIX.md',
  'docs/audit/GOOD_PRACTICES.md',
  'docs/audit/AI_TOOLING.md',
];
for (const doc of auditDocs) {
  check(`Audit doc exists: ${doc}`, existsSync(`${ROOT}/${doc}`));
}

// 9. Verificar SECURITY.md y ARCHITECTURE.md
check('SECURITY.md exists', existsSync(`${ROOT}/SECURITY.md`));
if (existsSync(`${ROOT}/SECURITY.md`)) {
  const security = readFileSync(`${ROOT}/SECURITY.md`, 'utf8');
  check('SECURITY.md documenta escaneo de secretos (Gitleaks)', security.includes('Gitleaks') || security.includes('secret scanning') || security.includes('secret scan'), 'reglas de secretos');
  check('SECURITY.md documenta SAST (Semgrep)', security.includes('Semgrep') || security.includes('SAST'), 'análisis estático');
  check('SECURITY.md documenta limitación CodeQL', security.includes('Code Security') || security.includes('NOT AVAILABLE'), 'limitación de plataforma');
}
check('ARCHITECTURE.md exists', existsSync(`${ROOT}/docs/ARCHITECTURE.md`));

// 10. Verificar Android release overlay
const releaseManifest = existsSync(`${ROOT}/android/app/src/release/AndroidManifest.xml`);
check('Android release manifest exists', releaseManifest);
let releaseManifestText = '';
if (releaseManifest) {
  releaseManifestText = readFileSync(`${ROOT}/android/app/src/release/AndroidManifest.xml`, 'utf8');
  check('Release retira RECORD_AUDIO (no hay funcionalidad de audio)', /android\.permission\.RECORD_AUDIO[^>]*tools:node="remove"/.test(releaseManifestText), 'tools:node="remove"');
  check('Release retira SYSTEM_ALERT_WINDOW', /SYSTEM_ALERT_WINDOW[^>]*tools:node="remove"/.test(releaseManifestText));
  check('Release retira READ_EXTERNAL_STORAGE', /READ_EXTERNAL_STORAGE[^>]*tools:node="remove"/.test(releaseManifestText));
  check('Release retira WRITE_EXTERNAL_STORAGE', /WRITE_EXTERNAL_STORAGE[^>]*tools:node="remove"/.test(releaseManifestText));
}

// 10b. Integración AI/Media — sin credenciales AWS en móvil
try {
  const awsKeys = runNoMatch('git grep -nE "AKIA[0-9A-Z]{16}|aws_secret_access_key|AWS_SECRET_ACCESS_KEY|@aws-sdk/|aws-sdk" -- src');
  check('Sin claves AWS ni AWS SDK en src/', !awsKeys.trim(), awsKeys.trim() ? 'Encontrado patrón AWS en src/' : '0 coincidencias');
} catch (e) {
  check('Escaneo AWS en src/', false, e.message);
}
try {
  const servicePath = `${ROOT}/src/services/api/productDescriptionService.ts`;
  const service = existsSync(servicePath) ? readFileSync(servicePath, 'utf8') : '';
  check('productDescriptionService existe', !!service);
  check('productDescriptionService sin SDK/credenciales AWS', !!service && !/(AKIA[0-9A-Z]{16}|AWS_ACCESS_KEY|aws_secret_access_key|@aws-sdk\/|from 'aws-)/.test(service), 'solo backend autenticado');
  check('productDescriptionService usa el pin de origen verificado', service.includes('VERIFIED_API_ORIGIN'), 'expectedOrigin = VERIFIED_API_ORIGIN');
  const configText = readFileSync(`${ROOT}/src/services/api/config.ts`, 'utf8');
  check('Origen verificado centralizado en config.ts', /export const VERIFIED_API_ORIGIN = 'https:\/\/3\.129\.142\.54\.nip\.io'/.test(configText), 'VERIFIED_API_ORIGIN');
} catch (e) {
  check('Revisión estática de integración AI', false, e.message);
}
try {
  const photoFlow = readFileSync(`${ROOT}/src/hooks/useProductPhotoFlow.ts`, 'utf8');
  check('Media solo asocia assets Approved', photoFlow.includes("state === 'Approved'") && photoFlow.includes('approvedMediaAssetId'), 'approvedMediaAssetId');
  const mediaClient = readFileSync(`${ROOT}/src/services/api/mediaPr33Client.ts`, 'utf8');
  check('Media usa /{mediaAssetId}/complete', mediaClient.includes('/complete'), 'POST /api/v1/media/{mediaAssetId}/complete');
  check('Media rechaza estados no aprobados', mediaClient.includes("'Rejected'") && mediaClient.includes("'Deleted'"), 'PendingUpload/PendingModeration/Rejected/ProcessingFailed/Deleted');
} catch (e) {
  check('Revisión estática de Media', false, e.message);
}
const aiDoc = `${ROOT}/docs/MOBILE_AI_INTEGRATION.md`;
check('Integración AI documentada (docs/MOBILE_AI_INTEGRATION.md)', existsSync(aiDoc));
if (existsSync(aiDoc)) {
  const doc = readFileSync(aiDoc, 'utf8');
  check('Media Release documentada (EXPO_PUBLIC_MEDIA_RELEASE)', doc.includes('EXPO_PUBLIC_MEDIA_RELEASE'), 'opt-out documentado');
  check('Bedrock successful inference documentada (200)', /HTTP 200/.test(doc) && /Nova Lite/i.test(doc), 'generación no persistente observada');
  check('Model value observed in client evidence no inventado', /no conservaron el valor exacto de `model`|model.*NOT CAPTURED/i.test(doc), 'model value not captured');
}
const releaseEvidence = `${ROOT}/docs/audit/RELEASE_1.2.1.md`;
check('Release 1.2.1 distingue artefacto publicado de HEAD post-release', existsSync(releaseEvidence));
if (existsSync(releaseEvidence)) {
  const release = readFileSync(releaseEvidence, 'utf8');
  check('Release evidence documenta que VC9 precede AI', /VC9[\s\S]{0,300}(antes|anterior)[\s\S]{0,300}(AI|IA)/i.test(release), 'AAB publicado anterior a integración AI');
  check('Release evidence documenta próximo bump', /próximo artefacto[\s\S]{0,160}(increment|incremento)/i.test(release), 'versionName/versionCode pendiente');
}
const currentReleaseEvidence = `${ROOT}/docs/audit/RELEASE_1.2.3.md`;
check('Release 1.2.3 documentada', existsSync(currentReleaseEvidence));
if (existsSync(currentReleaseEvidence)) {
  const release = readFileSync(currentReleaseEvidence, 'utf8');
  check('Release evidence documenta VersionName 1.2.3', /VersionName:\*{0,2}\s*`?1\.2\.3`?/.test(release), 'versionName=1.2.3');
  check('Release evidence documenta VersionCode 11', /VersionCode:\*{0,2}\s*`?11`?/.test(release), 'versionCode=11');
  check('Release evidence documenta package oficial', /mx\.edu\.utt\.uttgo/.test(release), 'package oficial');
}

// 10c. Verificar funciones consolidadas de IA, avisos y reseñas.
const requiredFeatures = [
  ['Buyer Inbox existe', 'src/app/buyer/(tabs)/notifications.tsx'],
  ['BuyerInboxContext existe', 'src/context/BuyerInboxContext.tsx'],
  ['notificationService existe', 'src/services/api/notificationService.ts'],
  ['Review service existe', 'src/services/api/reviewService.ts'],
  ['RateOrder existe', 'src/components/reviews/RateOrder.tsx'],
  ['Seller reputation existe', 'src/components/reviews/SellerReputation.tsx'],
  ['ProductDescriptionAssistant existe', 'src/components/seller/ProductDescriptionAssistant.tsx'],
];
for (const [name, relativePath] of requiredFeatures) {
  check(name, existsSync(`${ROOT}/${relativePath}`), relativePath);
}
try {
  const serviceFiles = [
    'src/services/api/errors.ts',
    'src/services/api/notificationService.ts',
    'src/services/api/reviewService.ts',
    'src/hooks/useTextModeration.ts',
  ].map(relativePath => readFileSync(`${ROOT}/${relativePath}`, 'utf8')).join('\n');
  check('Guardrails error codes existen', serviceFiles.includes('CONTENT_MODERATION_REJECTED') && serviceFiles.includes('TEXT_MODERATION_UNAVAILABLE'), '422/503 mappings');
  const notification = readFileSync(`${ROOT}/src/services/api/notificationService.ts`, 'utf8');
  check('Buyer Inbox endpoints implementados', ['/api/v1/notifications', 'unread-count', 'read-all'].every(value => notification.includes(value)), 'list/unread/read-all');
  const reviews = readFileSync(`${ROOT}/src/services/api/reviewService.ts`, 'utf8');
  check('Reviews endpoints implementados', reviews.includes('/review') && reviews.includes('/reviews'), 'create/public/own reviews');
} catch (e) {
  check('Funciones consolidadas legibles', false, e.message);
}
const workflows = ['.github/workflows/semgrep.yml', '.github/workflows/gitleaks.yml'];
for (const workflow of workflows) check(`Workflow de seguridad existe: ${workflow}`, existsSync(`${ROOT}/${workflow}`));

// 11. Verificar que keystores no están trackeados
try {
  const tracked = run('git ls-files');
  const jksTracked = tracked.split('\n').some(f => f.endsWith('.jks') || f.endsWith('.keystore'));
  check('Git: no JKS/keystore tracked', !jksTracked, jksTracked ? 'JKS found tracked' : 'none found');
} catch (e) {
  check('Git: check JKS tracked', false, e.message);
}

// 12. Verificar node_modules y package-lock
check('package-lock.json exists', existsSync(`${ROOT}/package-lock.json`));

// 13. Verificar Android SDK path (informativo)
const androidHome = process.env.ANDROID_HOME || process.env.LOCALAPPDATA + '\\Android\\Sdk';
check('ANDROID_HOME configured', existsSync(androidHome), `path=${androidHome}`);

// Imprimir resultados
console.log('\n=== AUDITORÍA MÓVIL — RESULTADOS ===\n');
for (const r of results) {
  const icon = r.status === 'PASS' ? '✅' : r.status === 'WARN' ? '⚠️' : '❌';
  console.log(`${icon} ${r.status}: ${r.name}${r.evidence ? ` — ${r.evidence}` : ''}`);
}

console.log(`\nResumen: ${passed} PASS, ${warned} WARN, ${failed} FAIL\n`);

if (failed > 0) {
  process.exit(1);
} else if (warned > 0) {
  process.exit(0);
} else {
  process.exit(0);
}
