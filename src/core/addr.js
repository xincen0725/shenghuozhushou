(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};

  /*
    地址与邮编：各国邮编格式（公开事实）与地址书写字段顺序。
    randomAddress 生成的街道、城市取自公开常见地名，门牌号为 1–999 随机数，结果标记 sample:true，
    只是格式示例，不代表真实住户地址。
  */

  /* 记录格式：[code, 中文名, 英文名, 邮编正则源, 邮编示例, 邮编字段名, 字段定义, 城市|邮编, 街道列表, cjk]
     字段定义形如 'state|省|city|市|...'，按当地书写顺序排列。 */
  var RAW = [
    ['CN', '中国', 'China', '^\\d{6}$', '100000', '邮政编码',
      'state|省|city|市|district|区/县|street|街道|house|门牌号|postcode|邮编',
      '北京|100000|上海|200000|广州|510000|深圳|518000|杭州|310000|成都|610000|南京|210000|武汉|430000',
      '中山路|解放路|人民路|建设路|和平路|南京路|新华路|文化路', true],
    ['US', '美国', 'United States', '^\\d{5}(-\\d{4})?$', '10001', 'ZIP Code',
      'house|门牌号|street|街道|city|城市|state|州|postcode|邮编',
      'New York|10001|Los Angeles|90001|Chicago|60601|Houston|77001|Seattle|98101|Boston|02101|Miami|33101',
      'Main Street|Oak Street|Pine Street|Maple Avenue|Broadway|First Avenue|Elm Street|Washington Avenue', false],
    ['JP', '日本', 'Japan', '^\\d{3}-?\\d{4}$', '100-0001', '郵便番号',
      'postcode|邮政编码|state|都道府县|city|市区町村|street|丁目番地|house|门牌号',
      '东京|100-0001|大阪|530-0001|京都|600-0001|札幌|060-0001|福冈|810-0001|名古屋|460-0001',
      '中央通り|駅前通り|桜通り|本町通り|銀座通り|公園通り', true],
    ['GB', '英国', 'United Kingdom', '^[A-Z]{1,2}\\d[A-Z\\d]?\\s?\\d[A-Z]{2}$', 'SW1A 1AA', 'Postcode',
      'house|门牌号|street|街道|city|城镇|postcode|邮编',
      'London|SW1A 1AA|Manchester|M1 1AE|Birmingham|B1 1AA|Edinburgh|EH1 1YZ|Leeds|LS1 1UR|Glasgow|G1 1AA',
      'High Street|Station Road|Church Lane|Victoria Road|Park Road|Kings Road|Mill Lane', false],
    ['DE', '德国', 'Germany', '^\\d{5}$', '10115', 'Postleitzahl',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Berlin|10115|München|80331|Hamburg|20095|Köln|50667|Frankfurt|60311|Stuttgart|70173',
      'Hauptstraße|Bahnhofstraße|Schulstraße|Gartenstraße|Kirchgasse|Lindenstraße', false],
    ['FR', '法国', 'France', '^\\d{5}$', '75001', 'Code postal',
      'house|门牌号|street|街道|postcode|邮编|city|城市',
      'Paris|75001|Lyon|69001|Marseille|13001|Toulouse|31000|Bordeaux|33000|Nice|06000',
      'Rue de la République|Avenue Victor Hugo|Rue des Écoles|Boulevard Saint-Germain|Rue de Rivoli', false],
    /* 加拿大 FSA 首字母只表示省/地区，D F I O Q U W Z 不用于首字母；
       其余两个字母位不用 D F I O Q U，所以不能只按「字母-数字-字母」放行。 */
    ['CA', '加拿大', 'Canada', '^[ABCEGHJKLMNPRSTVXY]\\d[ABCEGHJKLMNPRSTVWXYZ]\\s?\\d[ABCEGHJKLMNPRSTVWXYZ]\\d$', 'K1A 0B1', 'Postal Code',
      'house|门牌号|street|街道|city|城市|state|省|postcode|邮编',
      'Ottawa|K1A 0B1|Toronto|M5V 2T6|Vancouver|V6B 1A1|Montreal|H2Y 1C6|Calgary|T2P 1A1',
      'King Street|Queen Street|Main Street|Maple Avenue|Yonge Street|Bay Street', false],
    ['AU', '澳大利亚', 'Australia', '^\\d{4}$', '2000', 'Postcode',
      'house|门牌号|street|街道|city|城市|state|州|postcode|邮编',
      'Sydney|2000|Melbourne|3000|Brisbane|4000|Perth|6000|Adelaide|5000|Canberra|2600',
      'George Street|King Street|Queen Street|Collins Street|Elizabeth Street|Bourke Street', false],
    ['IT', '意大利', 'Italy', '^\\d{5}$', '00100', 'CAP',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Roma|00100|Milano|20121|Napoli|80121|Torino|10121|Firenze|50121',
      'Via Roma|Via Garibaldi|Via Mazzini|Corso Umberto|Via Nazionale|Via Dante', false],
    ['ES', '西班牙', 'Spain', '^\\d{5}$', '28001', 'Código postal',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Madrid|28001|Barcelona|08001|Valencia|46001|Sevilla|41001|Bilbao|48001',
      'Calle Mayor|Avenida de la Constitución|Calle Real|Paseo del Prado|Calle de Alcalá', false],
    ['NL', '荷兰', 'Netherlands', '^\\d{4}\\s?[A-Z]{2}$', '1012 AB', 'Postcode',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Amsterdam|1012 AB|Rotterdam|3011 AA|Utrecht|3511 AA|Den Haag|2511 AA',
      'Kerkstraat|Dorpsstraat|Molenstraat|Schoolstraat|Stationsstraat', false],
    ['BE', '比利时', 'Belgium', '^\\d{4}$', '1000', 'Code postal',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Brussel|1000|Antwerpen|2000|Gent|9000|Brugge|8000',
      'Kerkstraat|Rue de la Gare|Stationsstraat|Dorpstraat|Meir', false],
    ['CH', '瑞士', 'Switzerland', '^\\d{4}$', '8001', 'PLZ',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Zürich|8001|Genève|1201|Bern|3001|Basel|4001|Lausanne|1003',
      'Bahnhofstrasse|Hauptstrasse|Dorfstrasse|Seestrasse|Marktgasse', false],
    ['AT', '奥地利', 'Austria', '^\\d{4}$', '1010', 'PLZ',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Wien|1010|Graz|8010|Linz|4020|Salzburg|5020',
      'Hauptstraße|Bahnhofstraße|Kirchengasse|Schulstraße|Ringstraße', false],
    ['SE', '瑞典', 'Sweden', '^\\d{3}\\s?\\d{2}$', '111 22', 'Postnummer',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Stockholm|111 22|Göteborg|411 01|Malmö|211 01|Uppsala|752 20',
      'Storgatan|Kyrkogatan|Järnvägsgatan|Skolgatan|Kungsgatan', false],
    ['NO', '挪威', 'Norway', '^\\d{4}$', '0001', 'Postnummer',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Oslo|0001|Bergen|5003|Trondheim|7004|Stavanger|4001',
      'Storgata|Kirkeveien|Jernbanegata|Skolegata|Kongens gate', false],
    ['DK', '丹麦', 'Denmark', '^\\d{4}$', '1000', 'Postnummer',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'København|1000|Aarhus|8000|Odense|5000|Aalborg|9000',
      'Hovedgaden|Kirkegade|Stationsvej|Skolevej|Nørregade', false],
    ['FI', '芬兰', 'Finland', '^\\d{5}$', '00100', 'Postinumero',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Helsinki|00100|Espoo|02100|Tampere|33100|Turku|20100',
      'Keskuskatu|Kirkkokatu|Asemakatu|Koulukatu|Mannerheimintie', false],
    ['PL', '波兰', 'Poland', '^\\d{2}-\\d{3}$', '00-001', 'Kod pocztowy',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Warszawa|00-001|Kraków|30-001|Gdańsk|80-001|Wrocław|50-001',
      'ulica Marszałkowska|ulica Krakowska|ulica Długa|ulica Piotrkowska|ulica Warszawska', false],
    ['CZ', '捷克', 'Czechia', '^\\d{3}\\s?\\d{2}$', '110 00', 'PSČ',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Praha|110 00|Brno|602 00|Ostrava|702 00|Plzeň|301 00',
      'Václavské náměstí|Masarykova|Husova|Nádražní|Dlouhá', false],
    ['PT', '葡萄牙', 'Portugal', '^\\d{4}-\\d{3}$', '1000-001', 'Código postal',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Lisboa|1000-001|Porto|4000-001|Braga|4700-001',
      'Rua Augusta|Avenida da Liberdade|Rua do Comércio|Rua da República', false],
    ['GR', '希腊', 'Greece', '^\\d{3}\\s?\\d{2}$', '104 32', 'ΤΚ',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Athina|104 32|Thessaloniki|546 22|Patra|262 21',
      'Odos Ermou|Odos Athinas|Leoforos Vasilissis Sofias|Odos Tsimiski', false],
    ['RU', '俄罗斯', 'Russia', '^\\d{6}$', '101000', 'Почтовый индекс',
      'postcode|邮编|state|联邦主体|city|城市|street|街道|house|门牌号',
      'Moskva|101000|Sankt-Peterburg|190000|Novosibirsk|630000|Yekaterinburg|620000',
      'ulitsa Lenina|ulitsa Mira|ulitsa Sovetskaya|ulitsa Gagarina|ulitsa Pushkina', false],
    ['TR', '土耳其', 'Turkey', '^\\d{5}$', '34000', 'Posta kodu',
      'street|街道|house|门牌号|postcode|邮编|city|城市',
      'Istanbul|34000|Ankara|06100|Izmir|35000|Antalya|07000',
      'Atatürk Caddesi|Cumhuriyet Caddesi|İstiklal Caddesi|Bahçelievler Caddesi', false],
    ['IN', '印度', 'India', '^\\d{6}$', '110001', 'PIN Code',
      'house|门牌号|street|街道|city|城市|state|邦|postcode|邮编',
      'New Delhi|110001|Mumbai|400001|Bengaluru|560001|Chennai|600001|Kolkata|700001',
      'MG Road|Main Street|Station Road|Gandhi Road|Nehru Road', false],
    ['KR', '韩国', 'South Korea', '^\\d{5}$', '03051', '우편번호',
      'postcode|邮政编码|state|道/特别市|city|市|street|街道|house|门牌号',
      'Seoul|03051|Busan|47545|Incheon|21554|Daegu|41911',
      '테헤란로|세종대로|강남대로|종로|을지로', true],
    ['SG', '新加坡', 'Singapore', '^\\d{6}$', '018956', 'Postal Code',
      'house|门牌号|street|街道|city|城市|postcode|邮编',
      'Singapore|018956',
      'Orchard Road|Serangoon Road|Bukit Timah Road|Raffles Avenue|Shenton Way', false],
    ['MY', '马来西亚', 'Malaysia', '^\\d{5}$', '50000', 'Poskod',
      'house|门牌号|street|街道|city|城市|state|州|postcode|邮编',
      'Kuala Lumpur|50000|George Town|10000|Johor Bahru|80000|Ipoh|30000',
      'Jalan Bukit Bintang|Jalan Ampang|Jalan Petaling|Jalan Raja|Jalan Tun Razak', false],
    ['TH', '泰国', 'Thailand', '^\\d{5}$', '10110', 'รหัสไปรษณีย์',
      'house|门牌号|street|街道|city|城市|state|府|postcode|邮编',
      'Bangkok|10110|Chiang Mai|50000|Phuket|83000|Pattaya|20150',
      'Thanon Sukhumvit|Thanon Silom|Thanon Ratchadamri|Thanon Phetchaburi', false],
    ['VN', '越南', 'Vietnam', '^\\d{6}$', '100000', 'Mã bưu chính',
      'house|门牌号|street|街道|city|城市|postcode|邮编',
      'Ha Noi|100000|Ho Chi Minh|700000|Da Nang|500000|Hai Phong|180000',
      'Phố Hàng Bài|Đường Lê Lợi|Đường Nguyễn Huệ|Đường Trần Phú', false],
    ['ID', '印度尼西亚', 'Indonesia', '^\\d{5}$', '10110', 'Kode pos',
      'street|街道|house|门牌号|city|城市|postcode|邮编',
      'Jakarta|10110|Surabaya|60111|Bandung|40111|Medan|20111',
      'Jalan Sudirman|Jalan Thamrin|Jalan Braga|Jalan Malioboro|Jalan Gatot Subroto', false],
    ['PH', '菲律宾', 'Philippines', '^\\d{4}$', '1000', 'Postal Code',
      'house|门牌号|street|街道|city|城市|postcode|邮编',
      'Manila|1000|Cebu City|6000|Davao|8000|Makati|1200',
      'Ayala Avenue|Rizal Avenue|Quezon Avenue|Roxas Boulevard|Ortigas Avenue', false],
    ['TW', '中国台湾', 'Taiwan, China', '^\\d{3}(\\d{2})?$', '100', '郵遞區號',
      'postcode|邮编|city|城市|district|区|street|街道|house|门牌号',
      '台北|100|高雄|800|台中|400|台南|700',
      '中山路|忠孝東路|信義路|民生路|南京東路', true],
    ['BR', '巴西', 'Brazil', '^\\d{5}-?\\d{3}$', '01000-000', 'CEP',
      'street|街道|house|门牌号|city|城市|state|州|postcode|邮编',
      'São Paulo|01000-000|Rio de Janeiro|20000-000|Brasília|70000-000|Salvador|40000-000',
      'Avenida Paulista|Rua Augusta|Avenida Rio Branco|Rua da Assembleia', false],
    ['MX', '墨西哥', 'Mexico', '^\\d{5}$', '06000', 'Código Postal',
      'street|街道|house|门牌号|postcode|邮编|city|城市|state|州',
      'Ciudad de México|06000|Guadalajara|44100|Monterrey|64000|Puebla|72000',
      'Avenida Reforma|Calle Madero|Avenida Juárez|Calle Hidalgo|Avenida Insurgentes', false],
    ['AR', '阿根廷', 'Argentina', '^[A-Z]?\\d{4}[A-Z]{0,3}$', 'C1000ABC', 'Código Postal',
      'street|街道|house|门牌号|city|城市|postcode|邮编',
      'Buenos Aires|C1000ABC|Córdoba|X5000ABC|Rosario|S2000ABC',
      'Avenida de Mayo|Calle Florida|Avenida Santa Fe|Calle Corrientes', false],
    ['ZA', '南非', 'South Africa', '^\\d{4}$', '8001', 'Postal Code',
      'house|门牌号|street|街道|city|城市|postcode|邮编',
      'Cape Town|8001|Johannesburg|2000|Pretoria|0001|Durban|4001',
      'Long Street|Main Road|Church Street|Nelson Mandela Boulevard', false],
    ['EG', '埃及', 'Egypt', '^\\d{5}$', '11511', 'Postal Code',
      'house|门牌号|street|街道|city|城市|postcode|邮编',
      'Cairo|11511|Alexandria|21500|Giza|12511',
      'Tahrir Street|Corniche El Nil|Ramses Street|Gameat El Dowal Street', false],
    ['NG', '尼日利亚', 'Nigeria', '^\\d{6}$', '100001', 'Postal Code',
      'house|门牌号|street|街道|city|城市|postcode|邮编',
      'Lagos|100001|Abuja|900001|Kano|700001',
      'Broad Street|Marina Road|Allen Avenue|Ahmadu Bello Way', false],
    ['KE', '肯尼亚', 'Kenya', '^\\d{5}$', '00100', 'Postal Code',
      'house|门牌号|street|街道|city|城市|postcode|邮编',
      'Nairobi|00100|Mombasa|80100|Kisumu|40100',
      'Kenyatta Avenue|Moi Avenue|Mama Ngina Street|Waiyaki Way', false],
    ['SA', '沙特阿拉伯', 'Saudi Arabia', '^\\d{5}(-\\d{4})?$', '11564', 'Postal Code',
      'house|门牌号|street|街道|city|城市|postcode|邮编',
      'Riyadh|11564|Jeddah|21442|Dammam|31411',
      'King Fahd Road|Olaya Street|Tahlia Street|Prince Sultan Road', false],
    ['IL', '以色列', 'Israel', '^\\d{5,7}$', '9103401', 'מיקוד',
      'house|门牌号|street|街道|city|城市|postcode|邮编',
      'Jerusalem|9103401|Tel Aviv|6120101|Haifa|3100001',
      'Dizengoff Street|Herzl Street|Rothschild Boulevard|Jaffa Road', false],
    ['NZ', '新西兰', 'New Zealand', '^\\d{4}$', '1010', 'Postcode',
      'house|门牌号|street|街道|city|城市|postcode|邮编',
      'Auckland|1010|Wellington|6011|Christchurch|8011|Hamilton|3204',
      'Queen Street|Lambton Quay|High Street|Riccarton Road', false],
    ['IE', '爱尔兰', 'Ireland', '^[A-Z]\\d{2}\\s?[A-Z0-9]{4}$', 'D02 X285', 'Eircode',
      'house|门牌号|street|街道|city|城市|postcode|邮编',
      'Dublin|D02 X285|Cork|T12 X8Y9|Galway|H91 X8Y9',
      'O Connell Street|Grafton Street|Patrick Street|Shop Street', false],
    ['HK', '中国香港', 'Hong Kong, China', '', '', '无邮政编码',
      'street|街道|house|门牌号|district|区|city|城市',
      '香港|', '弥敦道|皇后大道中|轩尼诗道|广东道|德辅道中', true],
    ['AE', '阿联酋', 'United Arab Emirates', '', '', '无邮政编码',
      'street|街道|house|门牌号|district|区|city|城市',
      'Dubai|', 'Sheikh Zayed Road|Al Wasl Road|Jumeirah Beach Road|Khalifa Street', false],
    ['MO', '中国澳门', 'Macao, China', '', '', '无邮政编码',
      'street|街道|house|门牌号|city|城市',
      '澳门|', '新马路|友谊大马路|殷皇子大马路|南湾大马路', true]
  ];

  var COUNTRIES = RAW.map(function (r) {
    var pairs = r[6].split('|');
    var fields = [];
    for (var i = 0; i < pairs.length; i += 2) fields.push({ key: pairs[i], label: pairs[i + 1] });
    var cp = r[7].split('|');
    var cities = [];
    for (var j = 0; j + 1 < cp.length; j += 2) cities.push({ name: cp[j], postcode: cp[j + 1] || '' });
    return {
      code: r[0], zh: r[1], en: r[2],
      re: r[3] ? new RegExp(r[3], 'i') : null,
      example: r[4], postcodeLabel: r[5],
      fields: fields,
      cities: cities,
      streets: r[8].split('|').filter(Boolean),
      cjk: !!r[9]
    };
  });

  var BY_CODE = {};
  COUNTRIES.forEach(function (c) { BY_CODE[c.code] = c; });

  function normalizeCode(cc) {
    var s = String(cc === null || cc === undefined ? '' : cc).trim();
    if (!s) return '';
    var up = s.toUpperCase();
    if (BY_CODE[up]) return up;
    for (var i = 0; i < COUNTRIES.length; i += 1) {
      var c = COUNTRIES[i];
      if (c.zh === s || c.en.toLowerCase() === s.toLowerCase()) return c.code;
    }
    return '';
  }

  function lookup(cc) {
    var code = normalizeCode(cc);
    if (!code) return null;
    var c = BY_CODE[code];
    return { code: c.code, zh: c.zh, en: c.en, example: c.example, postcodeLabel: c.postcodeLabel,
      hasPostcode: !!c.re, fields: c.fields.slice(), cjk: c.cjk,
      cities: c.cities.map(function (x) { return x.name; }) };
  }

  function list() {
    return COUNTRIES.map(function (c) {
      return { code: c.code, zh: c.zh, en: c.en, example: c.example, hasPostcode: !!c.re };
    });
  }

  function cleanPostcode(code) {
    return String(code === null || code === undefined ? '' : code).trim().toUpperCase().replace(/\s+/g, ' ');
  }

  function validatePostcode(cc, code) {
    var key = normalizeCode(cc);
    if (!key) return { ok: false, reason: 'unknown-country' };
    var c = BY_CODE[key];
    if (!c.re) return { ok: false, reason: 'bad-postcode', none: true };
    var input = String(code === null || code === undefined ? '' : code).trim().toUpperCase();
    if (/\s{2,}/.test(input)) return { ok: false, code: input, country: c.code, countryZh: c.zh, reason: 'bad-postcode', example: c.example };
    var raw = cleanPostcode(input);
    if (!raw) return { ok: false, reason: 'bad-postcode' };
    /* 去空格再比一次，兼容 SW1A1AA / SW1A 1AA 两种写法 */
    var hit = c.re.test(raw) || c.re.test(raw.replace(/\s+/g, ''));
    return { ok: hit, code: raw, country: c.code, countryZh: c.zh,
      reason: hit ? undefined : 'bad-postcode', example: c.example };
  }

  function detectPostcode(code) {
    var raw = cleanPostcode(code);
    if (!raw) return { ok: false, reason: 'bad-postcode' };
    var tight = raw.replace(/\s+/g, '');
    var hits = COUNTRIES.filter(function (c) {
      return c.re && (c.re.test(raw) || c.re.test(tight));
    }).map(function (c) { return { code: c.code, zh: c.zh, en: c.en, example: c.example }; });
    if (!hits.length) return { ok: false, reason: 'bad-postcode' };
    return { ok: true, code: raw, matches: hits };
  }

  function fieldValue(c, parts, key) {
    var v = parts && parts[key] !== undefined && parts[key] !== null ? String(parts[key]).trim() : '';
    if (key === 'postcode') return v.toUpperCase();
    return v;
  }

  function formatAddress(cc, parts) {
    var key = normalizeCode(cc);
    if (!key) return { ok: false, reason: 'unknown-country' };
    var c = BY_CODE[key];
    var pieces = [];
    c.fields.forEach(function (f) {
      var v = fieldValue(c, parts, f.key);
      if (!v) return;
      if (f.key === 'house' && c.code === 'CN' && /^\d+$/.test(v)) v += '号';
      pieces.push(v);
    });
    if (!pieces.length) return { ok: false, reason: 'addr-empty-fields' };
    var text = c.cjk ? pieces.join(' ') : pieces.join(', ');
    return { ok: true, country: c.code, countryZh: c.zh, text: text, parts: parts || {} };
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function describe(c) {
    var out = [];
    c.fields.forEach(function (f) {
      out.push({ key: f.key, label: f.label, example: f.key === 'postcode' ? c.example : '' });
    });
    return out;
  }

  function randomAddress(cc) {
    var key = normalizeCode(cc);
    if (!key) return { ok: false, reason: 'unknown-country' };
    var c = BY_CODE[key];
    if (!c.streets.length || !c.cities.length) return { ok: false, reason: 'failed' };
    var city = pick(c.cities);
    var street = pick(c.streets);
    var house = String(1 + Math.floor(Math.random() * 999));
    var parts = { house: house, street: street, city: city.name };
    if (city.postcode) parts.postcode = city.postcode;
    var fmt = formatAddress(key, parts);
    if (!fmt.ok) return fmt;
    return {
      ok: true, sample: true, country: c.code, countryZh: c.zh,
      parts: parts, text: fmt.text, fields: describe(c)
    };
  }

  /* ---------- 末级邮编库 ---------- */
  /* 数据来自 data/postcodes.json：中国到区县级（zip\t省\t市\t区县），
     其余 40 国到末级邮编（前缀增量 + 地名 RLE 编码）。
     整包在首次使用时解压一次，各国块再按需解析并缓存。 */

  var pcDoc = null;
  var pcTried = false;
  var pcBlocks = {};

  function loadPostcodes() {
    if (pcDoc || pcTried) return pcDoc;
    pcTried = true;
    var box = root.SHT && root.SHT.inlinePacked;
    if (!box || typeof box.postcodes !== 'string' || !box.postcodes) return null;
    if (!root.SHT.pack || typeof root.SHT.pack.unpack !== 'function') return null;
    try {
      var text = root.SHT.pack.unpack(box.postcodes);
      pcDoc = JSON.parse(text);
    } catch (e) {
      pcDoc = null;
    }
    return pcDoc;
  }

  function postcodeMeta() {
    var d = loadPostcodes();
    if (!d || !d.meta) return { ok: false, reason: 'db-missing' };
    return {
      ok: true, source: d.meta.source, updatedAt: d.meta.updatedAt,
      count: d.meta.count, countries: d.meta.countries.slice(), cnCount: d.meta.cnCount
    };
  }

  /* 解码单国块：行按邮编排序，查找用二分（比建 map 省一半时间）。
     返回 { rows: [{pc, place, state}], pcs: [大写邮编] } */
  function decodeBlock(block) {
    var rows = [];
    var pcs = [];
    var prev = '';
    var place = '';
    var state = '';
    var lines = block.split('\n');
    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i];
      if (!line) continue;
      if (line.charAt(0) === '@') { state = line.slice(1); continue; }
      var tab = line.indexOf('\t');
      var head = tab >= 0 ? line.slice(0, tab) : line;
      var rest = tab >= 0 ? line.slice(tab + 1) : '';
      var bar = head.indexOf('|');
      var n = Number(head.slice(0, bar)) || 0;
      var pc = prev.slice(0, n) + head.slice(bar + 1);
      if (rest) place = rest;
      prev = pc;
      rows.push({ pc: pc, place: place, state: state });
      pcs.push(pc);
    }
    return { rows: rows, pcs: pcs };
  }

  /* 二分查找：pcs 按字符串升序（与排序时的 < 比较一致） */
  function bsearch(pcs, target) {
    var lo = 0;
    var hi = pcs.length - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      var v = pcs[mid];
      if (v === target) return mid;
      if (v < target) lo = mid + 1;
      else hi = mid - 1;
    }
    return -1;
  }

  function cnRows() {
    var d = loadPostcodes();
    if (!d || typeof d.cn !== 'string') return [];
    var out = [];
    var lines = d.cn.split('\n');
    for (var i = 0; i < lines.length; i += 1) {
      if (!lines[i]) continue;
      var f = lines[i].split('\t');
      out.push({ zip: f[0], province: f[1] || '', city: f[2] || '', district: f[3] || '' });
    }
    return out;
  }

  function countryRows(cc) {
    var key = normalizeCode(cc);
    if (!key) return null;
    if (key === 'CN') return cnRows();
    if (pcBlocks[key]) return pcBlocks[key].rows;
    var d = loadPostcodes();
    if (!d || !d.blocks || !d.blocks[key]) return null;
    pcBlocks[key] = decodeBlock(d.blocks[key]);
    return pcBlocks[key].rows;
  }

  /* 按邮编查末级地名：中国返回区县+市+省，其余接返回 place+state */
  function lookupPostcode(cc, code) {
    var key = normalizeCode(cc);
    if (!key) return { ok: false, reason: 'unknown-country' };
    if (!loadPostcodes()) return { ok: false, reason: 'db-missing' };
    var raw = cleanPostcode(code);
    if (!raw) return { ok: false, reason: 'bad-postcode' };
    if (key === 'CN') {
      var list = cnRows();
      /* 先精确匹配 6 位；否则按前缀匹配（用户可能只输前 5 位） */
      var exact = [];
      var prefix = [];
      for (var i = 0; i < list.length; i += 1) {
        if (list[i].zip === raw) exact.push(list[i]);
        else if (raw.length >= 3 && list[i].zip.slice(0, raw.length) === raw) prefix.push(list[i]);
      }
      var hit = exact.length ? exact : prefix;
      if (!hit.length) return { ok: false, reason: 'not-found' };
      return {
        ok: true, country: 'CN', countryZh: '中国', code: raw, exact: exact.length > 0,
        rows: hit.slice(0, 50).map(function (r) {
          return { postcode: r.zip, place: r.district, city: r.city, province: r.province };
        }),
        total: hit.length
      };
    }
    var rows = countryRows(key);
    if (!rows) return { ok: false, reason: 'no-postcode-data' };
    var blk = pcBlocks[key];
    var idx = bsearch(blk.pcs, raw);
    if (idx < 0) {
      /* 尝试按该国格式补空格再查（GB：SW1A1AA → SW1A 1AA；CA：M5V2T6 → M5V 2T6；NL：1011AB → 1011 AB） */
      var tight = raw.replace(/\s+/g, '');
      var spaced = '';
      if (key === 'GB' && /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(tight)) {
        spaced = tight.slice(0, tight.length - 3) + ' ' + tight.slice(-3);
      } else if (key === 'CA' && /^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(tight)) {
        spaced = tight.slice(0, 3) + ' ' + tight.slice(3);
      } else if (key === 'NL' && /^\d{4}[A-Z]{2}$/.test(tight)) {
        spaced = tight.slice(0, 4) + ' ' + tight.slice(4);
      }
      if (spaced) idx = bsearch(blk.pcs, spaced);
    }
    if (idx < 0) return { ok: false, reason: 'not-found' };
    var r = rows[idx];
    return {
      ok: true, country: key, countryZh: BY_CODE[key].zh, code: r.pc, exact: true,
      rows: [{ postcode: r.pc, place: r.place, city: r.place, province: r.state }], total: 1
    };
  }

  /* 按地名查邮编：中国按省/市/区县，其余按 place 或 state 子串匹配 */
  function searchPostcode(cc, query) {
    var key = normalizeCode(cc);
    if (!key) return { ok: false, reason: 'unknown-country' };
    if (!loadPostcodes()) return { ok: false, reason: 'db-missing' };
    var q = String(query === null || query === undefined ? '' : query).trim().toLowerCase();
    if (!q) return { ok: false, reason: 'empty' };
    if (key === 'CN') {
      var list = cnRows();
      var hit = list.filter(function (r) {
        return r.province.toLowerCase().indexOf(q) >= 0 || r.city.toLowerCase().indexOf(q) >= 0
          || r.district.toLowerCase().indexOf(q) >= 0 || r.zip === q;
      });
      return { ok: true, country: 'CN', countryZh: '中国', query: query, total: hit.length,
        rows: hit.slice(0, 100).map(function (r) { return { postcode: r.zip, place: r.district, city: r.city, province: r.province }; }) };
    }
    var rows = countryRows(key);
    if (!rows) return { ok: false, reason: 'no-postcode-data' };
    var hits = [];
    var total = 0;
    for (var i = 0; i < rows.length; i += 1) {
      if (rows[i].place.toLowerCase().indexOf(q) >= 0 || rows[i].state.toLowerCase().indexOf(q) >= 0) {
        total += 1;
        if (hits.length < 100) hits.push(rows[i]);
      }
    }
    return { ok: true, country: key, countryZh: BY_CODE[key].zh, query: query, total: total,
      rows: hits.map(function (r) { return { postcode: r.pc, place: r.place, city: r.place, province: r.state }; }) };
  }

  function hasPostcodeData(cc) {
    var key = normalizeCode(cc);
    if (!key) return false;
    var d = loadPostcodes();
    if (!d) return false;
    if (key === 'CN') return typeof d.cn === 'string' && d.cn.length > 0;
    return !!(d.blocks && d.blocks[key]);
  }

  SHT.addr = {
    list: list,
    lookup: lookup,
    validatePostcode: validatePostcode,
    detectPostcode: detectPostcode,
    formatAddress: formatAddress,
    randomAddress: randomAddress,
    postcodeMeta: postcodeMeta,
    lookupPostcode: lookupPostcode,
    searchPostcode: searchPostcode,
    hasPostcodeData: hasPostcodeData,
    count: function () { return COUNTRIES.length; }
  };

  if (typeof module === 'object' && module.exports) module.exports = SHT.addr;
})(typeof globalThis !== 'undefined' ? globalThis : this);
