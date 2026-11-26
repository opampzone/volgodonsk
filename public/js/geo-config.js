// public/js/geo-config.js
// Только справочник населённых пунктов и валидация.
// Никаких запросов к Dadata / Nominatim / GPS — регистрация по приглашению,
// человек получает ссылку от знакомого и сам знает, откуда он.

const ALLOWED_LOCATIONS = [
  'волгодонск', 'цимлянск', 'романовская', 'лагутники', 'парамонов',
  'погожев', 'солнечный', 'мокросоленый', 'саловский', 'сухая балка',
  'дубенцовская', 'морозов', 'пирожок', 'победа', 'донской',
  'краснодонский', 'мичуринский', 'свобода', 'потапов', 'егоров',
  'казинка', 'калинин', 'каргальская', 'савельевский', 'степной',
  'фролов', 'прогресс', 'виноградный', 'головное', 'рябичев',
  'большовская', 'сибирьковый', 'холодный', 'ясырев', 'семёнкин',
  'жуковская',
  'volgodonsk', 'tsimlyansk', 'romanovskaya', 'lagutniki', 'paramonov',
  'pogozhev', 'solnechny', 'mokrosoleny', 'salovsky', 'sukhaya balka',
  'dubentsovskaya', 'morozov', 'pirozhok', 'pobeda', 'donskoy',
  'krasnodonsky', 'michurinsky', 'svoboda', 'potapov', 'egorov',
  'kazinka', 'kalinin', 'kargalskaya', 'savelevsky', 'stepnoy',
  'frolov', 'progress', 'vinogradny', 'golovnoe', 'ryabichev',
  'bolshovskaya', 'sibirkovy', 'kholodny', 'yasyrev', 'semenkin',
  'zhukovskaya'
];

function normalizeLocation(loc) {
  if (!loc) return '';
  return loc.toLowerCase()
    .replace(/^(г\.?|город|ст\-ца|станица|х\.?|хутор|п\.?|посёлок|пос\.?|дер\.?|деревня|с\.?|село|рп\.?|рабочий поселок)\s+/i, '')
    .trim();
}

function transliterate(text) {
  const map = {
    'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'yo','ж':'zh',
    'з':'z','и':'i','й':'y','к':'k','л':'l','м':'m','н':'n','о':'o',
    'п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f','х':'kh','ц':'ts',
    'ч':'ch','ш':'sh','щ':'sch','ъ':'','ы':'y','ь':'','э':'e','ю':'yu','я':'ya'
  };
  return text.toLowerCase().split('').map(char => map[char] || char).join('');
}

function isValidLocation(location) {
  const normalized = normalizeLocation(location);
  const transliterated = transliterate(normalized);
  return ALLOWED_LOCATIONS.some(allowed =>
    normalized.includes(allowed) || transliterated.includes(allowed)
  );
}