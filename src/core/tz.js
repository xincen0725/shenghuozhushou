(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};

  /*
    时区数据：IANA 名称、中文标签、标准时偏移（分钟）、夏令时规则。
    夏令时用「起始月日 + 结束月日 + 偏移增量」描述，按当地日期判断，
    不依赖运行环境的时区数据库，也无需 Intl 的时区支持。
  */
  var ZONES = [
    { id: 'UTC', zh: '协调世界时', en: 'Coordinated Universal Time', std: 0, dst: null },
    { id: 'Pacific/Midway', zh: '中途岛', en: 'Midway Island', std: -660, dst: null },
    { id: 'Pacific/Honolulu', zh: '檀香山', en: 'Honolulu', std: -600, dst: null },
    { id: 'America/Anchorage', zh: '安克雷奇', en: 'Anchorage', std: -540, dst: { start: [3, 2, 0, 2], end: [11, 1, 0, 2], add: 60 } },
    { id: 'America/Los_Angeles', zh: '洛杉矶', en: 'Los Angeles', std: -480, dst: { start: [3, 2, 0, 2], end: [11, 1, 0, 2], add: 60 } },
    { id: 'America/Denver', zh: '丹佛', en: 'Denver', std: -420, dst: { start: [3, 2, 0, 2], end: [11, 1, 0, 2], add: 60 } },
    { id: 'America/Chicago', zh: '芝加哥', en: 'Chicago', std: -360, dst: { start: [3, 2, 0, 2], end: [11, 1, 0, 2], add: 60 } },
    { id: 'America/Mexico_City', zh: '墨西哥城', en: 'Mexico City', std: -360, dst: { start: [4, 1, 0, 2], end: [10, 5, 0, 2], add: 60, until: 2023 } },
    { id: 'America/New_York', zh: '纽约', en: 'New York', std: -300, dst: { start: [3, 2, 0, 2], end: [11, 1, 0, 2], add: 60 } },
    { id: 'America/Toronto', zh: '多伦多', en: 'Toronto', std: -300, dst: { start: [3, 2, 0, 2], end: [11, 1, 0, 2], add: 60 } },
    { id: 'America/Bogota', zh: '波哥大', en: 'Bogota', std: -300, dst: null },
    { id: 'America/Lima', zh: '利马', en: 'Lima', std: -300, dst: null },
    { id: 'America/Caracas', zh: '加拉加斯', en: 'Caracas', std: -240, dst: null },
    { id: 'America/Halifax', zh: '哈利法克斯', en: 'Halifax', std: -240, dst: { start: [3, 2, 0, 2], end: [11, 1, 0, 2], add: 60 } },
    { id: 'America/Santiago', zh: '圣地亚哥', en: 'Santiago', std: -240, dst: { start: [9, 1, 0, 0, 2], end: [4, 1, 0, 0], add: 60, from: 2016 } },
    { id: 'America/Sao_Paulo', zh: '圣保罗', en: 'Sao Paulo', std: -180, dst: { start: [10, 3, 0, 0], end: [2, 3, 6, 24], add: 60, from: 2012, until: 2018 } },
    { id: 'America/Argentina/Buenos_Aires', zh: '布宜诺斯艾利斯', en: 'Buenos Aires', std: -180, dst: null },
    { id: 'Atlantic/Azores', zh: '亚速尔群岛', en: 'Azores', std: -60, dst: { start: [3, 5, 0, 0], end: [10, 5, 0, 1], add: 60 } },
    { id: 'Atlantic/Reykjavik', zh: '雷克雅未克', en: 'Reykjavik', std: 0, dst: null },
    { id: 'Europe/London', zh: '伦敦', en: 'London', std: 0, dst: { start: [3, 5, 0, 1], end: [10, 5, 0, 2], add: 60 } },
    { id: 'Europe/Dublin', zh: '都柏林', en: 'Dublin', std: 0, dst: { start: [3, 5, 0, 1], end: [10, 5, 0, 2], add: 60 } },
    { id: 'Europe/Lisbon', zh: '里斯本', en: 'Lisbon', std: 0, dst: { start: [3, 5, 0, 1], end: [10, 5, 0, 2], add: 60 } },
    { id: 'Europe/Paris', zh: '巴黎', en: 'Paris', std: 60, dst: { start: [3, 5, 0, 2], end: [10, 5, 0, 3], add: 60 } },
    { id: 'Europe/Berlin', zh: '柏林', en: 'Berlin', std: 60, dst: { start: [3, 5, 0, 2], end: [10, 5, 0, 3], add: 60 } },
    { id: 'Europe/Madrid', zh: '马德里', en: 'Madrid', std: 60, dst: { start: [3, 5, 0, 2], end: [10, 5, 0, 3], add: 60 } },
    { id: 'Europe/Rome', zh: '罗马', en: 'Rome', std: 60, dst: { start: [3, 5, 0, 2], end: [10, 5, 0, 3], add: 60 } },
    { id: 'Europe/Amsterdam', zh: '阿姆斯特丹', en: 'Amsterdam', std: 60, dst: { start: [3, 5, 0, 2], end: [10, 5, 0, 3], add: 60 } },
    { id: 'Europe/Zurich', zh: '苏黎世', en: 'Zurich', std: 60, dst: { start: [3, 5, 0, 2], end: [10, 5, 0, 3], add: 60 } },
    { id: 'Europe/Stockholm', zh: '斯德哥尔摩', en: 'Stockholm', std: 60, dst: { start: [3, 5, 0, 2], end: [10, 5, 0, 3], add: 60 } },
    { id: 'Europe/Warsaw', zh: '华沙', en: 'Warsaw', std: 60, dst: { start: [3, 5, 0, 2], end: [10, 5, 0, 3], add: 60 } },
    { id: 'Europe/Prague', zh: '布拉格', en: 'Prague', std: 60, dst: { start: [3, 5, 0, 2], end: [10, 5, 0, 3], add: 60 } },
    { id: 'Europe/Vienna', zh: '维也纳', en: 'Vienna', std: 60, dst: { start: [3, 5, 0, 2], end: [10, 5, 0, 3], add: 60 } },
    { id: 'Africa/Lagos', zh: '拉各斯', en: 'Lagos', std: 60, dst: null },
    { id: 'Europe/Athens', zh: '雅典', en: 'Athens', std: 120, dst: { start: [3, 5, 0, 3], end: [10, 5, 0, 4], add: 60 } },
    { id: 'Europe/Helsinki', zh: '赫尔辛基', en: 'Helsinki', std: 120, dst: { start: [3, 5, 0, 3], end: [10, 5, 0, 4], add: 60 } },
    { id: 'Europe/Kyiv', zh: '基辅', en: 'Kyiv', std: 120, dst: { start: [3, 5, 0, 3], end: [10, 5, 0, 4], add: 60 } },
    { id: 'Europe/Bucharest', zh: '布加勒斯特', en: 'Bucharest', std: 120, dst: { start: [3, 5, 0, 3], end: [10, 5, 0, 4], add: 60 } },
    { id: 'Africa/Cairo', zh: '开罗', en: 'Cairo', std: 120, dst: { start: [4, 5, 5, 0], end: [10, 5, 4, 24], add: 60, from: 2023 } },
    { id: 'Africa/Johannesburg', zh: '约翰内斯堡', en: 'Johannesburg', std: 120, dst: null },
    { id: 'Asia/Jerusalem', zh: '耶路撒冷', en: 'Jerusalem', std: 120, dst: { start: [3, -2, 8, 2], end: [10, 0, 0, 2], add: 60 } },
    { id: 'Europe/Istanbul', zh: '伊斯坦布尔', en: 'Istanbul', std: 180, dst: null },
    { id: 'Europe/Moscow', zh: '莫斯科', en: 'Moscow', std: 180, dst: null },
    { id: 'Africa/Nairobi', zh: '内罗毕', en: 'Nairobi', std: 180, dst: null },
    { id: 'Asia/Riyadh', zh: '利雅得', en: 'Riyadh', std: 180, dst: null },
    { id: 'Asia/Tehran', zh: '德黑兰', en: 'Tehran', std: 210, dst: { start: [3, 22, 7, 0], end: [9, 21, 7, 0], add: 60, until: 2023 } },
    { id: 'Asia/Dubai', zh: '迪拜', en: 'Dubai', std: 240, dst: null },
    { id: 'Asia/Baku', zh: '巴库', en: 'Baku', std: 240, dst: null },
    { id: 'Asia/Karachi', zh: '卡拉奇', en: 'Karachi', std: 300, dst: null },
    { id: 'Asia/Tashkent', zh: '塔什干', en: 'Tashkent', std: 300, dst: null },
    { id: 'Asia/Kolkata', zh: '新德里', en: 'New Delhi', std: 330, dst: null },
    { id: 'Asia/Kathmandu', zh: '加德满都', en: 'Kathmandu', std: 345, dst: null },
    { id: 'Asia/Dhaka', zh: '达卡', en: 'Dhaka', std: 360, dst: null },
    { id: 'Asia/Yangon', zh: '仰光', en: 'Yangon', std: 390, dst: null },
    { id: 'Asia/Bangkok', zh: '曼谷', en: 'Bangkok', std: 420, dst: null },
    { id: 'Asia/Jakarta', zh: '雅加达', en: 'Jakarta', std: 420, dst: null },
    { id: 'Asia/Ho_Chi_Minh', zh: '胡志明市', en: 'Ho Chi Minh City', std: 420, dst: null },
    { id: 'Asia/Shanghai', zh: '北京', en: 'Beijing', std: 480, dst: null },
    { id: 'Asia/Hong_Kong', zh: '香港', en: 'Hong Kong', std: 480, dst: null },
    { id: 'Asia/Taipei', zh: '台北', en: 'Taipei', std: 480, dst: null },
    { id: 'Asia/Singapore', zh: '新加坡', en: 'Singapore', std: 480, dst: null },
    { id: 'Asia/Kuala_Lumpur', zh: '吉隆坡', en: 'Kuala Lumpur', std: 480, dst: null },
    { id: 'Asia/Manila', zh: '马尼拉', en: 'Manila', std: 480, dst: null },
    { id: 'Australia/Perth', zh: '珀斯', en: 'Perth', std: 480, dst: null },
    { id: 'Asia/Seoul', zh: '首尔', en: 'Seoul', std: 540, dst: null },
    { id: 'Asia/Tokyo', zh: '东京', en: 'Tokyo', std: 540, dst: null },
    { id: 'Australia/Adelaide', zh: '阿德莱德', en: 'Adelaide', std: 570, dst: { start: [10, 1, 0, 2], end: [4, 1, 0, 3], add: 60 } },
    { id: 'Australia/Sydney', zh: '悉尼', en: 'Sydney', std: 600, dst: { start: [10, 1, 0, 2], end: [4, 1, 0, 3], add: 60 } },
    { id: 'Australia/Melbourne', zh: '墨尔本', en: 'Melbourne', std: 600, dst: { start: [10, 1, 0, 2], end: [4, 1, 0, 3], add: 60 } },
    { id: 'Australia/Brisbane', zh: '布里斯班', en: 'Brisbane', std: 600, dst: null },
    { id: 'Pacific/Guam', zh: '关岛', en: 'Guam', std: 600, dst: null },
    { id: 'Pacific/Port_Moresby', zh: '莫尔兹比港', en: 'Port Moresby', std: 600, dst: null },
    { id: 'Pacific/Noumea', zh: '努美阿', en: 'Noumea', std: 660, dst: null },
    { id: 'Pacific/Auckland', zh: '奥克兰', en: 'Auckland', std: 720, dst: { start: [9, 5, 0, 2], end: [4, 1, 0, 3], add: 60 } },
    { id: 'Pacific/Fiji', zh: '苏瓦', en: 'Suva', std: 720, dst: { start: [11, 2, 6, 2], end: [1, 2, 6, 3], add: 60, from: 2017, until: 2021 } },
    { id: 'Pacific/Tongatapu', zh: '努库阿洛法', en: 'Nuku alofa', std: 780, dst: null },
    { id: 'Pacific/Kiritimati', zh: '圣诞岛', en: 'Kiritimati', std: 840, dst: null }
  ];

  var byId = {};
  ZONES.forEach(function (z) { byId[z.id] = z; });

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* 某年某月第 n 个星期 w 的日期；w: 0=周日 */
  function nthWeekday(year, month, weekday, nth) {
    var first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    var offset = (weekday - first + 7) % 7;
    return 1 + offset + (nth - 1) * 7;
  }

  function lastWeekday(year, month, weekday) {
    var last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    var lastDow = new Date(Date.UTC(year, month - 1, last)).getUTCDay();
    return last - ((lastDow - weekday + 7) % 7);
  }

  /*
    rule: [月, 第几个或日或偏移, 星期几, 小时, 最小日]；第几个为 0 表示当月最后一个。
    星期几为 7 表示固定日（第几个=几号，如伊朗波斯历新年 3 月 21 日）；
    星期几为 8 表示「当月最后一个周日 + 第几个天」（第几个可为负，
    如以色列开始=最后周日的前两天周五）。
    小时为当地墙上时间（起始=标准时、结束=夏令时）；24 表示次日 00:00
    （如埃及 10 月最后周四 24:00 结束）。最小日：结果必须 ≥ 该日
    （智利「9 月第一个周日但不含 9 月 1 日」）。先折算成 UTC，再迭代收敛。
  */
  function ruleDate(year, rule, zone, stdFallback) {
    var month = rule[0];
    var nth = rule[1];
    var weekday = rule[2];
    var hour = rule[3] || 0;
    var minDay = rule[4] || 0;
    var day;
    if (weekday === 7) day = nth;
    else if (weekday === 8) day = lastWeekday(year, month, 0) + nth;
    else day = nth === 0 || nth === 5 ? lastWeekday(year, month, weekday) : nthWeekday(year, month, weekday, nth);
    if (minDay && day < minDay) day += 7;
    var naive = Date.UTC(year, month - 1, day, hour, 0, 0);
    var base = stdFallback !== undefined ? stdFallback : (zone ? zone.std : 0);
    return naive - base * 60000;
  }

  function isDst(zone, utcMs) {
    if (!zone || !zone.dst) return false;
    var year = new Date(utcMs).getUTCFullYear();
    var stdOff = zone.std;
    var add = zone.dst.add || 60;
    var start = ruleDate(year, zone.dst.start, zone, stdOff);
    var end = ruleDate(year, zone.dst.end, zone, stdOff + add);
    /* from/until 锚定「夏令时区间的起始年」：南半球 1-2 月仍处于上年 11 月
       开始的区间（如巴西 2019 年初），按 utc 年判断会误伤 */
    var southern = zone.dst.start[0] > zone.dst.end[0];
    var ruleYear = southern && utcMs < start ? year - 1 : year;
    /* until：该起始年及其后不再实行（墨西哥城 2022-10 废除、巴西 2019 取消）；
       from：该起始年之前不实行（开罗 2023 恢复、圣保罗 2017 前未启用本规则） */
    if (zone.dst.until !== undefined && ruleYear >= zone.dst.until) return false;
    if (zone.dst.from !== undefined && ruleYear < zone.dst.from) return false;
    /* 南半球：起始在年末、结束在年初，区间跨越年界 */
    if (start <= end) return utcMs >= start && utcMs < end;
    return utcMs >= start || utcMs < end;
  }

  function offsetMinutes(zone, utcMs) {
    if (!zone) return 0;
    return zone.std + (isDst(zone, utcMs) ? (zone.dst.add || 60) : 0);
  }

  function formatOffset(minutes) {
    /* 非数值输入不该拼出 UTC+NaN:NaN，返回空串交由调用方处理 */
    if (!isFinite(minutes)) return '';
    var sign = minutes < 0 ? '-' : '+';
    var abs = Math.abs(minutes);
    return 'UTC' + sign + pad(Math.floor(abs / 60)) + ':' + pad(abs % 60);
  }

  function zoneInfo(id, utcMs) {
    var zone = byId[id];
    if (!zone) return null;
    var ms = utcMs === undefined ? Date.now() : Number(utcMs);
    var off = offsetMinutes(zone, ms);
    var local = new Date(ms + off * 60000);
    var dstOn = isDst(zone, ms);
    return {
      ok: true,
      id: zone.id,
      zh: zone.zh,
      en: zone.en,
      offset: off,
      offsetText: formatOffset(off),
      dst: dstOn,
      local: local,
      date: local.getUTCFullYear() + '-' + pad(local.getUTCMonth() + 1) + '-' + pad(local.getUTCDate()),
      time: pad(local.getUTCHours()) + ':' + pad(local.getUTCMinutes()) + ':' + pad(local.getUTCSeconds()),
      weekday: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][local.getUTCDay()]
    };
  }

  /* 把某个时区的本地时刻转成 UTC 时间戳；用于跨时区会议时间换算 */
  function localToUtc(id, dateText, timeText) {
    var zone = byId[id];
    if (!zone) return { ok: false, reason: 'unknown-zone' };
    var dm = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(dateText || '').trim());
    var tm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(timeText || '').trim());
    if (!dm) return { ok: false, reason: 'bad-date' };
    if (!tm) return { ok: false, reason: 'bad-time' };
    var year = Number(dm[1]);
    var month = Number(dm[2]);
    var day = Number(dm[3]);
    var hour = Number(tm[1]);
    var minute = Number(tm[2]);
    var second = Number(tm[3] || 0);
    /* Date.UTC 会把 13 月、32 日静默进位，必须自行校验范围 */
    if (month < 1 || month > 12) return { ok: false, reason: 'bad-date' };
    if (hour > 23 || minute > 59 || second > 59) return { ok: false, reason: 'bad-time' };
    var daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (day < 1 || day > daysInMonth) return { ok: false, reason: 'bad-date' };
    var naive = Date.UTC(year, month - 1, day, hour, minute, second);
    /* 先用标准时偏移得到候选，再用该候选时刻重算偏移，处理夏令时切换边界 */
    var guess = naive - zone.std * 60000;
    var off = offsetMinutes(zone, guess);
    var utcMs = naive - off * 60000;
    var off2 = offsetMinutes(zone, utcMs);
    if (off2 !== off) utcMs = naive - off2 * 60000;
    var local = new Date(utcMs + offsetMinutes(zone, utcMs) * 60000);
    if (local.getUTCFullYear() !== year || local.getUTCMonth() + 1 !== month || local.getUTCDate() !== day
      || local.getUTCHours() !== hour || local.getUTCMinutes() !== minute || local.getUTCSeconds() !== second) {
      return { ok: false, reason: 'nonexistent-local-time' };
    }
    return { ok: true, utcMs: utcMs, offset: offsetMinutes(zone, utcMs) };
  }

  function convert(utcMs, ids) {
    var wanted = Array.isArray(ids) && ids.length ? ids : ZONES.map(function (z) { return z.id; });
    return wanted.map(function (id) { return zoneInfo(id, utcMs); }).filter(Boolean);
  }

  function zonesNow(utcMs) {
    var ms = utcMs === undefined ? Date.now() : Number(utcMs);
    return ZONES.map(function (z) { return zoneInfo(z.id, ms); });
  }

  function search(q) {
    var needle = String(q === null || q === undefined ? '' : q).trim().toLowerCase();
    if (!needle) return ZONES.slice();
    /* 偏移写法容错：+08:00、08:00、UTC+8 都按「UTC+08:00」口径匹配 */
    var m = /^(?:utc)?([+-]?\d{1,2})(?::(\d{2}))?$/.exec(needle);
    if (m) {
      var sign = /^-/.test(m[1]) ? -1 : 1;
      var offMinutes = sign * (Math.abs(Number(m[1])) * 60 + (m[2] ? Number(m[2]) : 0));
      var offText = formatOffset(offMinutes).toLowerCase();
      return ZONES.filter(function (z) {
        return z.std === offMinutes;
      });
    }
    return ZONES.filter(function (z) {
      return z.id.toLowerCase().indexOf(needle) >= 0
        || z.zh.indexOf(needle) >= 0
        || z.en.toLowerCase().indexOf(needle) >= 0
        || formatOffset(z.std).toLowerCase() === needle;
    });
  }

  SHT.tz = {
    zones: ZONES,
    info: zoneInfo,
    offsetMinutes: offsetMinutes,
    formatOffset: formatOffset,
    localToUtc: localToUtc,
    convert: convert,
    zonesNow: zonesNow,
    search: search,
    count: ZONES.length
  };

  if (typeof module === 'object' && module.exports) module.exports = SHT.tz;
})(typeof globalThis !== 'undefined' ? globalThis : this);
