const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../beit-avraham-web/node_modules/typescript');

function loadTs(relPath) {
  const fullPath = path.join(__dirname, '../beit-avraham-web/src', relPath);
  const source = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  const context = { exports: {}, URL, console };
  vm.runInNewContext(transpiled, context);
  return context.exports;
}

function run() {
  const parser = loadTs('lib/content/transcriptParser.ts');
  const validator = loadTs('lib/content/validate.ts');

  // 1. Normalización de URLs de YouTube (todos los formatos comunes)
  const expectedEmbed = 'https://www.youtube-nocookie.com/embed/MvF15g_3Fek?enablejsapi=1';
  const youtubeUrls = [
    'https://www.youtube.com/watch?v=MvF15g_3Fek',
    'https://www.youtube.com/watch?v=MvF15g_3Fek&t=125s&list=PL123',
    'https://m.youtube.com/watch?v=MvF15g_3Fek',
    'https://youtu.be/MvF15g_3Fek?si=abc123',
    'https://www.youtube.com/live/MvF15g_3Fek?feature=share',
    'https://www.youtube.com/shorts/MvF15g_3Fek',
    'https://www.youtube.com/embed/MvF15g_3Fek',
    'https://www.youtube-nocookie.com/embed/MvF15g_3Fek?enablejsapi=1',
    'youtu.be/MvF15g_3Fek'
  ];
  for (const url of youtubeUrls) {
    const normalized = parser.normalizeYouTubeUrl(url);
    assert.ok(normalized, `Debe normalizar ${url}`);
    assert.equal(normalized.videoId, 'MvF15g_3Fek');
    assert.equal(normalized.embedUrl, expectedEmbed);
  }
  assert.equal(parser.normalizeYouTubeUrl('https://vimeo.com/123456'), null);
  assert.equal(parser.normalizeYouTubeUrl('https://example.com/video.mp4'), null);
  assert.equal(parser.normalizeYouTubeUrl('https://youtu.be/short'), null);

  // 2. Parseo SRT (YouTube Studio) con BOM, CRLF, entidades HTML y etiquetas
  const srt = '\uFEFF1\r\n00:00:02,500 --> 00:00:08,000\r\n<i>Bienvenidos</i> a la clase de Shabat &amp; Halajá.\r\n\r\n'
    + '2\r\n00:00:10,000 --> 00:00:20,000\r\n[Música] Hoy analizamos las melajot según la Mishná.\r\n\r\n'
    + '3\r\n00:03:25,000 --> 00:03:45,000\r\nEn la segunda parte estudiamos el Shulján Aruj y el Talmud.\r\n';
  const srtResult = parser.buildPassagesFromTranscript(srt, { targetBlockSeconds: 180 });
  assert.equal(srtResult.format, 'srt');
  assert.equal(srtResult.cuesCount, 3);
  assert.equal(srtResult.passages.length, 2);
  assert.equal(srtResult.passages[0].seconds, 2);
  assert.equal(srtResult.passages[0].time, '00:02');
  assert(!srtResult.passages[0].text.includes('<i>'));
  assert(!srtResult.passages[0].text.includes('[Música]'));
  assert(srtResult.passages[0].text.includes('Shabat & Halajá'));
  assert(srtResult.passages[0].tags.includes('Shabat'));
  assert(srtResult.passages[0].tags.includes('Halajá'));
  assert.equal(srtResult.passages[1].seconds, 205);
  assert.equal(srtResult.passages[1].time, '03:25');
  assert.equal(srtResult.durationLabel, '4 min');

  // 3. Parseo WebVTT rodante de YouTube (deduplicación de solapamiento + timestamps inline + >1h)
  const vtt = [
    'WEBVTT',
    'Kind: captions',
    'Language: es',
    '',
    'NOTE comentario interno ignorado',
    '',
    '00:00:00.000 --> 00:00:04.000 align:start position:0%',
    'Estudiar la Torá<00:00:01.200><c> cada mañana</c> transforma el día.',
    '',
    '00:00:04.000 --> 00:00:08.500',
    'Estudiar la Torá cada mañana transforma el día.',
    'El Rambam explica este principio con claridad.',
    '',
    '01:05:12.400 --> 01:05:30.000',
    'Para cerrar, revisamos la Parashá de esta semana.'
  ].join('\n');
  const vttResult = parser.buildPassagesFromTranscript(vtt, { targetBlockSeconds: 180 });
  assert.equal(vttResult.format, 'vtt');
  assert.equal(vttResult.passages.length, 2);
  const firstCount = vttResult.passages[0].text.split('Estudiar la Torá cada mañana transforma el día.').length - 1;
  assert.equal(firstCount, 1, 'No debe duplicar líneas rodantes de WebVTT');
  assert(vttResult.passages[0].text.includes('El Rambam explica'));
  assert.equal(vttResult.passages[1].seconds, 3912);
  assert.equal(vttResult.passages[1].time, '01:05:12');
  assert.equal(vttResult.durationLabel, '1 h 6 min');

  // 4. Transcripción copiada del botón "Mostrar transcripción" de YouTube (2 líneas) y Meet/Tactiq (1 línea)
  const ytCopied = [
    '0:00',
    'Shalom a todos, comenzamos la clase de Kashrut.',
    '0:42',
    'La regla de carne y leche aparece tres veces en la Torá.',
    '4:10',
    'Ahora vemos la explicación mística del Zóhar sobre Din y Jesed.'
  ].join('\n');
  const ytResult = parser.buildPassagesFromTranscript(ytCopied, { targetBlockSeconds: 180 });
  assert.equal(ytResult.format, 'timestamped');
  assert.equal(ytResult.passages.length, 2);
  assert.equal(ytResult.passages[0].seconds, 0);
  assert.equal(ytResult.passages[0].time, '00:00');
  assert.equal(ytResult.passages[1].seconds, 250);
  assert.equal(ytResult.passages[1].time, '04:10');
  assert(ytResult.passages[1].tags.includes('Cábala'));

  const inlineMeet = [
    '[00:05] Moré: Empezamos con Tefilá y Modo Aní.',
    '(02:30) - Pregunta de estudiante sobre las bendiciones.'
  ].join('\n');
  const inlineResult = parser.buildPassagesFromTranscript(inlineMeet, { targetBlockSeconds: 120 });
  assert.equal(inlineResult.format, 'timestamped');
  assert.equal(inlineResult.passages.length, 2);
  assert.equal(inlineResult.passages[0].seconds, 5);
  assert.equal(inlineResult.passages[1].seconds, 150);

  // 5. Texto plano sin timestamps genera advertencia explícita y bloque en 00:00
  const plainResult = parser.buildPassagesFromTranscript('Clase grabada sin marcas de tiempo sobre Pirkei Avot.');
  assert.equal(plainResult.format, 'plain');
  assert.equal(plainResult.passages.length, 1);
  assert.equal(plainResult.passages[0].seconds, 0);
  assert.equal(plainResult.warnings.length, 1);

  // 6. Texto vacío devuelve 0 pasajes + advertencia
  const emptyResult = parser.buildPassagesFromTranscript('   \n  ');
  assert.equal(emptyResult.passages.length, 0);
  assert.equal(emptyResult.warnings.length, 1);

  // 7. Los pasajes generados satisfacen validatePayload('shiur', ...) sin errores
  const validationError = validator.validatePayload('shiur', {
    id: 'shabat-meet-01',
    title: 'Clase grabada de Shabat',
    topic: 'HALAJÁ & SHABAT',
    subtitle: 'Grabación de Google Meet',
    teacher: 'Moré Julio Valdez',
    duration: srtResult.durationLabel,
    sourceType: 'embed',
    videoUrl: parser.normalizeYouTubeUrl('https://youtu.be/MvF15g_3Fek').embedUrl,
    description: 'Clase importada automáticamente desde SRT.',
    tags: ['Shabat'],
    passages: srtResult.passages
  });
  assert.equal(validationError, null, `El payload generado debe ser válido: ${validationError}`);

  console.log('PASS: normalizador YouTube, SRT, WebVTT rodante, texto YouTube/Meet, texto plano y validación Shiur.');
}

run();
