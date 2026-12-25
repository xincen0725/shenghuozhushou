(function (root) {
  'use strict';

  var SHT = root.SHT = root.SHT || {};

  /*
    国家与地区基础数据：ISO 3166-1 alpha-2 / alpha-3 / 数字码、中英文名、国际区号、货币、所属大洲。
    字段以 | 分隔，记录以换行分隔，加载时解析，避免逐条对象字面量的体积开销。
  */
  var RAW = [
    'AD|AND|020|安道尔|Andorra|376|EUR|欧洲',
    'AE|ARE|784|阿联酋|United Arab Emirates|971|AED|亚洲',
    'AF|AFG|004|阿富汗|Afghanistan|93|AFN|亚洲',
    'AG|ATG|028|安提瓜和巴布达|Antigua and Barbuda|1268|XCD|北美洲',
    'AI|AIA|660|安圭拉|Anguilla|1264|XCD|北美洲',
    'AL|ALB|008|阿尔巴尼亚|Albania|355|ALL|欧洲',
    'AM|ARM|051|亚美尼亚|Armenia|374|AMD|亚洲',
    'AO|AGO|024|安哥拉|Angola|244|AOA|非洲',
    'AQ|ATA|010|南极洲|Antarctica|672|USD|南极洲',
    'AR|ARG|032|阿根廷|Argentina|54|ARS|南美洲',
    'AS|ASM|016|美属萨摩亚|American Samoa|1684|USD|大洋洲',
    'AT|AUT|040|奥地利|Austria|43|EUR|欧洲',
    'AU|AUS|036|澳大利亚|Australia|61|AUD|大洋洲',
    'AW|ABW|533|阿鲁巴|Aruba|297|AWG|北美洲',
    'AX|ALA|248|奥兰群岛|Aland Islands|358|EUR|欧洲',
    'AZ|AZE|031|阿塞拜疆|Azerbaijan|994|AZN|亚洲',
    'BA|BIH|070|波黑|Bosnia and Herzegovina|387|BAM|欧洲',
    'BB|BRB|052|巴巴多斯|Barbados|1246|BBD|北美洲',
    'BD|BGD|050|孟加拉国|Bangladesh|880|BDT|亚洲',
    'BE|BEL|056|比利时|Belgium|32|EUR|欧洲',
    'BF|BFA|854|布基纳法索|Burkina Faso|226|XOF|非洲',
    'BG|BGR|100|保加利亚|Bulgaria|359|BGN|欧洲',
    'BH|BHR|048|巴林|Bahrain|973|BHD|亚洲',
    'BI|BDI|108|布隆迪|Burundi|257|BIF|非洲',
    'BJ|BEN|204|贝宁|Benin|229|XOF|非洲',
    'BL|BLM|652|圣巴泰勒米|Saint Barthelemy|590|EUR|北美洲',
    'BM|BMU|060|百慕大|Bermuda|1441|BMD|北美洲',
    'BN|BRN|096|文莱|Brunei|673|BND|亚洲',
    'BO|BOL|068|玻利维亚|Bolivia|591|BOB|南美洲',
    'BQ|BES|535|荷属加勒比|Caribbean Netherlands|599|USD|北美洲',
    'BR|BRA|076|巴西|Brazil|55|BRL|南美洲',
    'BS|BHS|044|巴哈马|Bahamas|1242|BSD|北美洲',
    'BT|BTN|064|不丹|Bhutan|975|BTN|亚洲',
    'BV|BVT|074|布韦岛|Bouvet Island|47|NOK|南极洲',
    'BW|BWA|072|博茨瓦纳|Botswana|267|BWP|非洲',
    'BY|BLR|112|白俄罗斯|Belarus|375|BYN|欧洲',
    'BZ|BLZ|084|伯利兹|Belize|501|BZD|北美洲',
    'CC|CCK|166|科科斯群岛|Cocos Islands|61|AUD|亚洲',
    'CD|COD|180|刚果民主共和国|DR Congo|243|CDF|非洲',
    'CF|CAF|140|中非|Central African Republic|236|XAF|非洲',
    'CG|COG|178|刚果共和国|Congo|242|XAF|非洲',
    'CH|CHE|756|瑞士|Switzerland|41|CHF|欧洲',
    'CI|CIV|384|科特迪瓦|Cote d Ivoire|225|XOF|非洲',
    'CK|COK|184|库克群岛|Cook Islands|682|NZD|大洋洲',
    'CL|CHL|152|智利|Chile|56|CLP|南美洲',
    'CM|CMR|120|喀麦隆|Cameroon|237|XAF|非洲',
    'CN|CHN|156|中国|China|86|CNY|亚洲',
    'CO|COL|170|哥伦比亚|Colombia|57|COP|南美洲',
    'CR|CRI|188|哥斯达黎加|Costa Rica|506|CRC|北美洲',
    'CU|CUB|192|古巴|Cuba|53|CUP|北美洲',
    'CV|CPV|132|佛得角|Cape Verde|238|CVE|非洲',
    'CW|CUW|531|库拉索|Curacao|599|ANG|北美洲',
    'CX|CXR|162|圣诞岛|Christmas Island|61|AUD|亚洲',
    'CY|CYP|196|塞浦路斯|Cyprus|357|EUR|亚洲',
    'CZ|CZE|203|捷克|Czechia|420|CZK|欧洲',
    'DE|DEU|276|德国|Germany|49|EUR|欧洲',
    'DJ|DJI|262|吉布提|Djibouti|253|DJF|非洲',
    'DK|DNK|208|丹麦|Denmark|45|DKK|欧洲',
    'DM|DMA|212|多米尼克|Dominica|1767|XCD|北美洲',
    'DO|DOM|214|多米尼加|Dominican Republic|1809|DOP|北美洲',
    'DZ|DZA|012|阿尔及利亚|Algeria|213|DZD|非洲',
    'EC|ECU|218|厄瓜多尔|Ecuador|593|USD|南美洲',
    'EE|EST|233|爱沙尼亚|Estonia|372|EUR|欧洲',
    'EG|EGY|818|埃及|Egypt|20|EGP|非洲',
    'EH|ESH|732|西撒哈拉|Western Sahara|212|MAD|非洲',
    'ER|ERI|232|厄立特里亚|Eritrea|291|ERN|非洲',
    'ES|ESP|724|西班牙|Spain|34|EUR|欧洲',
    'ET|ETH|231|埃塞俄比亚|Ethiopia|251|ETB|非洲',
    'FI|FIN|246|芬兰|Finland|358|EUR|欧洲',
    'FJ|FJI|242|斐济|Fiji|679|FJD|大洋洲',
    'FK|FLK|238|福克兰群岛|Falkland Islands|500|FKP|南美洲',
    'FM|FSM|583|密克罗尼西亚|Micronesia|691|USD|大洋洲',
    'FO|FRO|234|法罗群岛|Faroe Islands|298|DKK|欧洲',
    'FR|FRA|250|法国|France|33|EUR|欧洲',
    'GA|GAB|266|加蓬|Gabon|241|XAF|非洲',
    'GB|GBR|826|英国|United Kingdom|44|GBP|欧洲',
    'GD|GRD|308|格林纳达|Grenada|1473|XCD|北美洲',
    'GE|GEO|268|格鲁吉亚|Georgia|995|GEL|亚洲',
    'GF|GUF|254|法属圭亚那|French Guiana|594|EUR|南美洲',
    'GG|GGY|831|根西岛|Guernsey|44|GBP|欧洲',
    'GH|GHA|288|加纳|Ghana|233|GHS|非洲',
    'GI|GIB|292|直布罗陀|Gibraltar|350|GIP|欧洲',
    'GL|GRL|304|格陵兰|Greenland|299|DKK|北美洲',
    'GM|GMB|270|冈比亚|Gambia|220|GMD|非洲',
    'GN|GIN|324|几内亚|Guinea|224|GNF|非洲',
    'GP|GLP|312|瓜德罗普|Guadeloupe|590|EUR|北美洲',
    'GQ|GNQ|226|赤道几内亚|Equatorial Guinea|240|XAF|非洲',
    'GR|GRC|300|希腊|Greece|30|EUR|欧洲',
    'GS|SGS|239|南乔治亚|South Georgia|500|GBP|南极洲',
    'GT|GTM|320|危地马拉|Guatemala|502|GTQ|北美洲',
    'GU|GUM|316|关岛|Guam|1671|USD|大洋洲',
    'GW|GNB|624|几内亚比绍|Guinea-Bissau|245|XOF|非洲',
    'GY|GUY|328|圭亚那|Guyana|592|GYD|南美洲',
    'HK|HKG|344|中国香港|Hong Kong|852|HKD|亚洲',
    'HM|HMD|334|赫德岛|Heard Island|61|AUD|南极洲',
    'HN|HND|340|洪都拉斯|Honduras|504|HNL|北美洲',
    'HR|HRV|191|克罗地亚|Croatia|385|EUR|欧洲',
    'HT|HTI|332|海地|Haiti|509|HTG|北美洲',
    'HU|HUN|348|匈牙利|Hungary|36|HUF|欧洲',
    'ID|IDN|360|印度尼西亚|Indonesia|62|IDR|亚洲',
    'IE|IRL|372|爱尔兰|Ireland|353|EUR|欧洲',
    'IL|ISR|376|以色列|Israel|972|ILS|亚洲',
    'IM|IMN|833|马恩岛|Isle of Man|44|GBP|欧洲',
    'IN|IND|356|印度|India|91|INR|亚洲',
    'IO|IOT|086|英属印度洋领地|British Indian Ocean Territory|246|USD|亚洲',
    'IQ|IRQ|368|伊拉克|Iraq|964|IQD|亚洲',
    'IR|IRN|364|伊朗|Iran|98|IRR|亚洲',
    'IS|ISL|352|冰岛|Iceland|354|ISK|欧洲',
    'IT|ITA|380|意大利|Italy|39|EUR|欧洲',
    'JE|JEY|832|泽西岛|Jersey|44|GBP|欧洲',
    'JM|JAM|388|牙买加|Jamaica|1876|JMD|北美洲',
    'JO|JOR|400|约旦|Jordan|962|JOD|亚洲',
    'JP|JPN|392|日本|Japan|81|JPY|亚洲',
    'KE|KEN|404|肯尼亚|Kenya|254|KES|非洲',
    'KG|KGZ|417|吉尔吉斯斯坦|Kyrgyzstan|996|KGS|亚洲',
    'KH|KHM|116|柬埔寨|Cambodia|855|KHR|亚洲',
    'KI|KIR|296|基里巴斯|Kiribati|686|AUD|大洋洲',
    'KM|COM|174|科摩罗|Comoros|269|KMF|非洲',
    'KN|KNA|659|圣基茨和尼维斯|Saint Kitts and Nevis|1869|XCD|北美洲',
    'KP|PRK|408|朝鲜|North Korea|850|KPW|亚洲',
    'KR|KOR|410|韩国|South Korea|82|KRW|亚洲',
    'KW|KWT|414|科威特|Kuwait|965|KWD|亚洲',
    'KY|CYM|136|开曼群岛|Cayman Islands|1345|KYD|北美洲',
    'KZ|KAZ|398|哈萨克斯坦|Kazakhstan|7|KZT|亚洲',
    'LA|LAO|418|老挝|Laos|856|LAK|亚洲',
    'LB|LBN|422|黎巴嫩|Lebanon|961|LBP|亚洲',
    'LC|LCA|662|圣卢西亚|Saint Lucia|1758|XCD|北美洲',
    'LI|LIE|438|列支敦士登|Liechtenstein|423|CHF|欧洲',
    'LK|LKA|144|斯里兰卡|Sri Lanka|94|LKR|亚洲',
    'LR|LBR|430|利比里亚|Liberia|231|LRD|非洲',
    'LS|LSO|426|莱索托|Lesotho|266|LSL|非洲',
    'LT|LTU|440|立陶宛|Lithuania|370|EUR|欧洲',
    'LU|LUX|442|卢森堡|Luxembourg|352|EUR|欧洲',
    'LV|LVA|428|拉脱维亚|Latvia|371|EUR|欧洲',
    'LY|LBY|434|利比亚|Libya|218|LYD|非洲',
    'MA|MAR|504|摩洛哥|Morocco|212|MAD|非洲',
    'MC|MCO|492|摩纳哥|Monaco|377|EUR|欧洲',
    'MD|MDA|498|摩尔多瓦|Moldova|373|MDL|欧洲',
    'ME|MNE|499|黑山|Montenegro|382|EUR|欧洲',
    'MF|MAF|663|法属圣马丁|Saint Martin|590|EUR|北美洲',
    'MG|MDG|450|马达加斯加|Madagascar|261|MGA|非洲',
    'MH|MHL|584|马绍尔群岛|Marshall Islands|692|USD|大洋洲',
    'MK|MKD|807|北马其顿|North Macedonia|389|MKD|欧洲',
    'ML|MLI|466|马里|Mali|223|XOF|非洲',
    'MM|MMR|104|缅甸|Myanmar|95|MMK|亚洲',
    'MN|MNG|496|蒙古|Mongolia|976|MNT|亚洲',
    'MO|MAC|446|中国澳门|Macao|853|MOP|亚洲',
    'MP|MNP|580|北马里亚纳群岛|Northern Mariana Islands|1670|USD|大洋洲',
    'MQ|MTQ|474|马提尼克|Martinique|596|EUR|北美洲',
    'MR|MRT|478|毛里塔尼亚|Mauritania|222|MRU|非洲',
    'MS|MSR|500|蒙特塞拉特|Montserrat|1664|XCD|北美洲',
    'MT|MLT|470|马耳他|Malta|356|EUR|欧洲',
    'MU|MUS|480|毛里求斯|Mauritius|230|MUR|非洲',
    'MV|MDV|462|马尔代夫|Maldives|960|MVR|亚洲',
    'MW|MWI|454|马拉维|Malawi|265|MWK|非洲',
    'MX|MEX|484|墨西哥|Mexico|52|MXN|北美洲',
    'MY|MYS|458|马来西亚|Malaysia|60|MYR|亚洲',
    'MZ|MOZ|508|莫桑比克|Mozambique|258|MZN|非洲',
    'NA|NAM|516|纳米比亚|Namibia|264|NAD|非洲',
    'NC|NCL|540|新喀里多尼亚|New Caledonia|687|XPF|大洋洲',
    'NE|NER|562|尼日尔|Niger|227|XOF|非洲',
    'NF|NFK|574|诺福克岛|Norfolk Island|672|AUD|大洋洲',
    'NG|NGA|566|尼日利亚|Nigeria|234|NGN|非洲',
    'NI|NIC|558|尼加拉瓜|Nicaragua|505|NIO|北美洲',
    'NL|NLD|528|荷兰|Netherlands|31|EUR|欧洲',
    'NO|NOR|578|挪威|Norway|47|NOK|欧洲',
    'NP|NPL|524|尼泊尔|Nepal|977|NPR|亚洲',
    'NR|NRU|520|瑙鲁|Nauru|674|AUD|大洋洲',
    'NU|NIU|570|纽埃|Niue|683|NZD|大洋洲',
    'NZ|NZL|554|新西兰|New Zealand|64|NZD|大洋洲',
    'OM|OMN|512|阿曼|Oman|968|OMR|亚洲',
    'PA|PAN|591|巴拿马|Panama|507|PAB|北美洲',
    'PE|PER|604|秘鲁|Peru|51|PEN|南美洲',
    'PF|PYF|258|法属波利尼西亚|French Polynesia|689|XPF|大洋洲',
    'PG|PNG|598|巴布亚新几内亚|Papua New Guinea|675|PGK|大洋洲',
    'PH|PHL|608|菲律宾|Philippines|63|PHP|亚洲',
    'PK|PAK|586|巴基斯坦|Pakistan|92|PKR|亚洲',
    'PL|POL|616|波兰|Poland|48|PLN|欧洲',
    'PM|SPM|666|圣皮埃尔和密克隆|Saint Pierre and Miquelon|508|EUR|北美洲',
    'PN|PCN|612|皮特凯恩群岛|Pitcairn Islands|64|NZD|大洋洲',
    'PR|PRI|630|波多黎各|Puerto Rico|1787|USD|北美洲',
    'PS|PSE|275|巴勒斯坦|Palestine|970|ILS|亚洲',
    'PT|PRT|620|葡萄牙|Portugal|351|EUR|欧洲',
    'PW|PLW|585|帕劳|Palau|680|USD|大洋洲',
    'PY|PRY|600|巴拉圭|Paraguay|595|PYG|南美洲',
    'QA|QAT|634|卡塔尔|Qatar|974|QAR|亚洲',
    'RE|REU|638|留尼汪|Reunion|262|EUR|非洲',
    'RO|ROU|642|罗马尼亚|Romania|40|RON|欧洲',
    'RS|SRB|688|塞尔维亚|Serbia|381|RSD|欧洲',
    'RU|RUS|643|俄罗斯|Russia|7|RUB|欧洲',
    'RW|RWA|646|卢旺达|Rwanda|250|RWF|非洲',
    'SA|SAU|682|沙特阿拉伯|Saudi Arabia|966|SAR|亚洲',
    'SB|SLB|090|所罗门群岛|Solomon Islands|677|SBD|大洋洲',
    'SC|SYC|690|塞舌尔|Seychelles|248|SCR|非洲',
    'SD|SDN|729|苏丹|Sudan|249|SDG|非洲',
    'SE|SWE|752|瑞典|Sweden|46|SEK|欧洲',
    'SG|SGP|702|新加坡|Singapore|65|SGD|亚洲',
    'SH|SHN|654|圣赫勒拿|Saint Helena|290|SHP|非洲',
    'SI|SVN|705|斯洛文尼亚|Slovenia|386|EUR|欧洲',
    'SJ|SJM|744|斯瓦尔巴和扬马延|Svalbard and Jan Mayen|47|NOK|欧洲',
    'SK|SVK|703|斯洛伐克|Slovakia|421|EUR|欧洲',
    'SL|SLE|694|塞拉利昂|Sierra Leone|232|SLE|非洲',
    'SM|SMR|674|圣马力诺|San Marino|378|EUR|欧洲',
    'SN|SEN|686|塞内加尔|Senegal|221|XOF|非洲',
    'SO|SOM|706|索马里|Somalia|252|SOS|非洲',
    'SR|SUR|740|苏里南|Suriname|597|SRD|南美洲',
    'SS|SSD|728|南苏丹|South Sudan|211|SSP|非洲',
    'ST|STP|678|圣多美和普林西比|Sao Tome and Principe|239|STN|非洲',
    'SV|SLV|222|萨尔瓦多|El Salvador|503|USD|北美洲',
    'SX|SXM|534|荷属圣马丁|Sint Maarten|1721|ANG|北美洲',
    'SY|SYR|760|叙利亚|Syria|963|SYP|亚洲',
    'SZ|SWZ|748|埃斯瓦蒂尼|Eswatini|268|SZL|非洲',
    'TC|TCA|796|特克斯和凯科斯群岛|Turks and Caicos Islands|1649|USD|北美洲',
    'TD|TCD|148|乍得|Chad|235|XAF|非洲',
    'TF|ATF|260|法属南方领地|French Southern Territories|262|EUR|南极洲',
    'TG|TGO|768|多哥|Togo|228|XOF|非洲',
    'TH|THA|764|泰国|Thailand|66|THB|亚洲',
    'TJ|TJK|762|塔吉克斯坦|Tajikistan|992|TJS|亚洲',
    'TK|TKL|772|托克劳|Tokelau|690|NZD|大洋洲',
    'TL|TLS|626|东帝汶|Timor-Leste|670|USD|亚洲',
    'TM|TKM|795|土库曼斯坦|Turkmenistan|993|TMT|亚洲',
    'TN|TUN|788|突尼斯|Tunisia|216|TND|非洲',
    'TO|TON|776|汤加|Tonga|676|TOP|大洋洲',
    'TR|TUR|792|土耳其|Turkey|90|TRY|亚洲',
    'TT|TTO|780|特立尼达和多巴哥|Trinidad and Tobago|1868|TTD|北美洲',
    'TV|TUV|798|图瓦卢|Tuvalu|688|AUD|大洋洲',
    'TW|TWN|158|中国台湾|Taiwan|886|TWD|亚洲',
    'TZ|TZA|834|坦桑尼亚|Tanzania|255|TZS|非洲',
    'UA|UKR|804|乌克兰|Ukraine|380|UAH|欧洲',
    'UG|UGA|800|乌干达|Uganda|256|UGX|非洲',
    'CA|CAN|124|加拿大|Canada|1|CAD|北美洲',
    'US|USA|840|美国|United States|1|USD|北美洲',
    'UM|UMI|581|美国本土外小岛屿|US Minor Outlying Islands|1|USD|大洋洲',
    'UY|URY|858|乌拉圭|Uruguay|598|UYU|南美洲',
    'UZ|UZB|860|乌兹别克斯坦|Uzbekistan|998|UZS|亚洲',
    'VA|VAT|336|梵蒂冈|Vatican City|379|EUR|欧洲',
    'VC|VCT|670|圣文森特和格林纳丁斯|Saint Vincent and the Grenadines|1784|XCD|北美洲',
    'VE|VEN|862|委内瑞拉|Venezuela|58|VES|南美洲',
    'VG|VGB|092|英属维尔京群岛|British Virgin Islands|1284|USD|北美洲',
    'VI|VIR|850|美属维尔京群岛|US Virgin Islands|1340|USD|北美洲',
    'VN|VNM|704|越南|Vietnam|84|VND|亚洲',
    'VU|VUT|548|瓦努阿图|Vanuatu|678|VUV|大洋洲',
    'WF|WLF|876|瓦利斯和富图纳|Wallis and Futuna|681|XPF|大洋洲',
    'WS|WSM|882|萨摩亚|Samoa|685|WST|大洋洲',
    'YE|YEM|887|也门|Yemen|967|YER|亚洲',
    'YT|MYT|175|马约特|Mayotte|262|EUR|非洲',
    'ZA|ZAF|710|南非|South Africa|27|ZAR|非洲',
    'ZM|ZMB|894|赞比亚|Zambia|260|ZMW|非洲',
    'ZW|ZWE|716|津巴布韦|Zimbabwe|263|ZWL|非洲'
  ];

  var list = [];
  var byIso2 = {};
  var byIso3 = {};
  var byDial = {};
  /* 共享区号的默认国家（NANP +1→US、+7→RU、+44→GB 等）：注册序决定候选首位 */
  var DIAL_PRIMARY = { '1': 'US', '7': 'RU', '44': 'GB', '47': 'NO', '61': 'AU', '64': 'NZ', '212': 'MA', '262': 'RE', '358': 'FI', '500': 'FK', '590': 'GP', '599': 'CW', '672': 'NF' };

  RAW.forEach(function (line) {
    var f = line.split('|');
    if (f.length < 8) return;
    var item = {
      iso2: f[0],
      iso3: f[1],
      numeric: f[2],
      zh: f[3],
      en: f[4],
      dial: f[5],
      currency: f[6],
      region: f[7]
    };
    list.push(item);
    byIso2[item.iso2] = item;
    byIso3[item.iso3] = item;
    if (!byDial[item.dial]) byDial[item.dial] = [];
    byDial[item.dial].push(item);
  });
  /* 重排共享区号组：主国家排首位，长度消歧失败时回退到它 */
  Object.keys(DIAL_PRIMARY).forEach(function (dial) {
    var arr = byDial[dial];
    if (!arr || arr.length < 2) return;
    var primary = DIAL_PRIMARY[dial];
    arr.sort(function (a, b) {
      if (a.iso2 === primary) return -1;
      if (b.iso2 === primary) return 1;
      return 0;
    });
  });

  var CURRENCY_NAMES = {
    AED: '阿联酋迪拉姆', AFN: '阿富汗尼', ALL: '阿尔巴尼亚列克', AMD: '亚美尼亚德拉姆',
    ANG: '荷属安的列斯盾', AOA: '安哥拉宽扎', ARS: '阿根廷比索', AUD: '澳大利亚元',
    AWG: '阿鲁巴弗罗林', AZN: '阿塞拜疆马纳特', BAM: '波黑可兑换马克', BBD: '巴巴多斯元',
    BDT: '孟加拉塔卡', BGN: '保加利亚列弗', BHD: '巴林第纳尔', BIF: '布隆迪法郎',
    BMD: '百慕大元', BND: '文莱元', BOB: '玻利维亚诺', BRL: '巴西雷亚尔',
    BSD: '巴哈马元', BTN: '不丹努尔特鲁姆', BWP: '博茨瓦纳普拉', BYN: '白俄罗斯卢布',
    BZD: '伯利兹元', CAD: '加拿大元', CDF: '刚果法郎', CHF: '瑞士法郎',
    CLP: '智利比索', CNY: '人民币', COP: '哥伦比亚比索', CRC: '哥斯达黎加科朗',
    CUP: '古巴比索', CVE: '佛得角埃斯库多', CZK: '捷克克朗', DJF: '吉布提法郎',
    DKK: '丹麦克朗', DOP: '多米尼加比索', DZD: '阿尔及利亚第纳尔', EGP: '埃及镑',
    ERN: '厄立特里亚纳克法', ETB: '埃塞俄比亚比尔', EUR: '欧元', FJD: '斐济元',
    FKP: '福克兰群岛镑', GBP: '英镑', GEL: '格鲁吉亚拉里', GHS: '加纳塞地',
    GIP: '直布罗陀镑', GMD: '冈比亚达拉西', GNF: '几内亚法郎', GTQ: '危地马拉格查尔',
    GYD: '圭亚那元', HKD: '港元', HNL: '洪都拉斯伦皮拉', HTG: '海地古德',
    HUF: '匈牙利福林', IDR: '印尼盾', ILS: '以色列新谢克尔', INR: '印度卢比',
    IQD: '伊拉克第纳尔', IRR: '伊朗里亚尔', ISK: '冰岛克朗', JMD: '牙买加元',
    JOD: '约旦第纳尔', JPY: '日元', KES: '肯尼亚先令', KGS: '吉尔吉斯斯坦索姆',
    KHR: '柬埔寨瑞尔', KMF: '科摩罗法郎', KPW: '朝鲜元', KRW: '韩元',
    KWD: '科威特第纳尔', KYD: '开曼群岛元', KZT: '哈萨克斯坦坚戈', LAK: '老挝基普',
    LBP: '黎巴嫩镑', LKR: '斯里兰卡卢比', LRD: '利比里亚元', LSL: '莱索托洛蒂',
    LYD: '利比亚第纳尔', MAD: '摩洛哥迪拉姆', MDL: '摩尔多瓦列伊', MGA: '马达加斯加阿里亚里',
    MKD: '马其顿第纳尔', MMK: '缅甸元', MNT: '蒙古图格里克', MOP: '澳门元',
    MRU: '毛里塔尼亚乌吉亚', MUR: '毛里求斯卢比', MVR: '马尔代夫拉菲亚', MWK: '马拉维克瓦查',
    MXN: '墨西哥比索', MYR: '马来西亚林吉特', MZN: '莫桑比克梅蒂卡尔', NAD: '纳米比亚元',
    NGN: '尼日利亚奈拉', NIO: '尼加拉瓜科多巴', NOK: '挪威克朗', NPR: '尼泊尔卢比',
    NZD: '新西兰元', OMR: '阿曼里亚尔', PAB: '巴拿马巴波亚', PEN: '秘鲁索尔',
    PGK: '巴布亚新几内亚基那', PHP: '菲律宾比索', PKR: '巴基斯坦卢比', PLN: '波兰兹罗提',
    PYG: '巴拉圭瓜拉尼', QAR: '卡塔尔里亚尔', RON: '罗马尼亚列伊', RSD: '塞尔维亚第纳尔',
    RUB: '俄罗斯卢布', RWF: '卢旺达法郎', SAR: '沙特里亚尔', SBD: '所罗门群岛元',
    SCR: '塞舌尔卢比', SDG: '苏丹镑', SEK: '瑞典克朗', SGD: '新加坡元',
    SHP: '圣赫勒拿镑', SLE: '塞拉利昂利昂', SOS: '索马里先令', SRD: '苏里南元',
    SSP: '南苏丹镑', STN: '圣多美多布拉', SYP: '叙利亚镑', SZL: '埃斯瓦蒂尼里兰吉尼',
    THB: '泰铢', TJS: '塔吉克斯坦索莫尼', TMT: '土库曼斯坦马纳特', TND: '突尼斯第纳尔',
    TOP: '汤加潘加', TRY: '土耳其里拉', TTD: '特立尼达和多巴哥元', TWD: '新台币',
    TZS: '坦桑尼亚先令', UAH: '乌克兰格里夫纳', UGX: '乌干达先令', USD: '美元',
    UYU: '乌拉圭比索', UZS: '乌兹别克斯坦苏姆', VES: '委内瑞拉玻利瓦尔', VND: '越南盾',
    VUV: '瓦努阿图瓦图', WST: '萨摩亚塔拉', XAF: '中非法郎', XCD: '东加勒比元',
    XOF: '西非法郎', XPF: '太平洋法郎', YER: '也门里亚尔', ZAR: '南非兰特',
    ZMW: '赞比亚克瓦查', ZWL: '津巴布韦元'
  };

  /* 意大利等少数国家国内号码保留前导 0，不做干线前缀剥离 */
  var KEEP_TRUNK_ZERO = { IT: true, SM: true, VA: true };

  function normalizeIso(input) {
    var s = String(input === null || input === undefined ? '' : input).trim().toUpperCase();
    if (byIso2[s] || byIso3[s]) return byIso2[s] ? s : byIso3[s].iso2;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].zh === s || list[i].en.toUpperCase() === s) return list[i].iso2;
    }
    return null;
  }

  function lookup(iso) {
    var key = normalizeIso(iso);
    return key ? byIso2[key] : null;
  }

  function byCalling(code) {
    var digits = String(code === null || code === undefined ? '' : code).replace(/[^0-9]/g, '');
    return digits && byDial[digits] ? byDial[digits].slice() : [];
  }

  function search(q) {
    var needle = String(q === null || q === undefined ? '' : q).trim().toLowerCase();
    if (!needle) return list.slice();
    return list.filter(function (c) {
      return c.iso2.toLowerCase() === needle
        || c.iso3.toLowerCase() === needle
        || c.numeric === needle
        || c.zh.indexOf(needle) >= 0
        || c.en.toLowerCase().indexOf(needle) >= 0
        || c.dial.indexOf(needle.replace(/^\+/, '')) === 0
        || c.currency.toLowerCase() === needle;
    });
  }

  function regions() {
    var seen = Object.create(null);
    var out = [];
    list.forEach(function (c) { if (!seen[c.region]) { seen[c.region] = 1; out.push(c.region); } });
    return out;
  }

  /*
    国际号码解析：支持 + 前缀、00 国际前缀、纯数字。
    区号按最长前缀匹配国家，再校验长度区间，不做任何猜测补全。
  */
  var NATIONAL_LEN = {
    CN: [11], US: [10], CA: [10], GB: [10], JP: [10], KR: [9, 10], DE: [10, 11],
    FR: [9], IT: [9, 10], ES: [9], RU: [10], IN: [10], BR: [10, 11], AU: [9],
    SG: [8], HK: [8], MO: [8], TW: [9], MY: [9, 10], TH: [9], VN: [9, 10],
    ID: [9, 10, 11], PH: [10], NZ: [8, 9], NL: [9], BE: [8, 9], CH: [9],
    AT: [10, 11], SE: [9], NO: [8], DK: [8], FI: [9, 10], PL: [9], PT: [9],
    IE: [9], GR: [10], CZ: [9], HU: [9], RO: [9], UA: [9], TR: [10],
    ZA: [9], EG: [10], NG: [10], KE: [9], AE: [9], SA: [9], IL: [9],
    MX: [10], AR: [10], CL: [9], CO: [10], PE: [9],
    KZ: [10]
  };

  function parsePhone(input, defaultIso) {
    var raw = String(input === null || input === undefined ? '' : input).trim();
    if (!raw) return { ok: false, reason: 'empty' };

    var plus = raw.charAt(0) === '+';
    var digits = raw.replace(/[^0-9]/g, '');
    if (!digits) return { ok: false, reason: 'no-digits' };

    var hadIntlPrefix = false;
    if (digits.slice(0, 2) === '00') {
      digits = digits.slice(2);
      hadIntlPrefix = true;
    }

    var country = null;
    var national = '';
    var sharedDial = null;
    var isInternational = plus || hadIntlPrefix;

    if (isInternational) {
      /* 最长前缀匹配：4 位优先，逐级回退到 1 位 */
      for (var len = 4; len >= 1; len -= 1) {
        var head = digits.slice(0, len);
        if (byDial[head] && digits.length > len) {
          national = digits.slice(len);
          /* 共享区号（如 +1 CA/UM/US、+7 KZ/RU）按号码长度匹配候选国；
             无长度信息或多个匹配时取注册序首位并标注 sharedDial 供 UI 提示 */
          var cands = byDial[head];
          if (cands.length > 1) {
            var byLen = [];
            for (var ci = 0; ci < cands.length; ci += 1) {
              var cl = NATIONAL_LEN[cands[ci].iso2];
              if (cl && cl.indexOf(national.length) >= 0) byLen.push(cands[ci]);
            }
            country = byLen.length ? byLen[0] : cands[0];
            if (byLen.length !== 1) sharedDial = cands.map(function (c) { return c.iso2; });
          } else {
            country = cands[0];
          }
          break;
        }
      }
      if (!country) return { ok: false, reason: 'unknown-country-code', digits: digits };
    } else {
      var fallback = normalizeIso(defaultIso || 'CN');
      country = fallback ? byIso2[fallback] : null;
      if (!country) return { ok: false, reason: 'no-country' };
      national = digits;
      /*
        国内格式只剥离一个干线前缀 0，且按该地区规则决定是否剥离。
        不做「号码已含本国区号」的推断——那会在 81x 开头的日本国内号码这类场景上误截断。
      */
      if (national.charAt(0) === '0' && !KEEP_TRUNK_ZERO[country.iso2]) {
        national = national.slice(1);
      }
    }

    if (!national) return { ok: false, reason: 'no-national-number', country: country.iso2 };
    if (isInternational && (country.dial + national).length > 15) {
      return { ok: false, reason: 'too-long-e164', country: country.iso2 };
    }
    if (isInternational && sharedDial === null) {
      var allCands = byDial[country.dial];
      if (allCands && allCands.length > 1) {
        sharedDial = allCands.map(function (c) { return c.iso2; });
      }
    }

    var expect = NATIONAL_LEN[country.iso2];
    var lenOk = !expect || expect.indexOf(national.length) >= 0;
    var e164 = '+' + country.dial + national;

    return {
      ok: true,
      e164: e164,
      country: country.iso2,
      countryName: country.zh,
      countryEn: country.en,
      dial: '+' + country.dial,
      national: national,
      nationalLen: national.length,
      lengthOk: lenOk,
      expectedLen: expect || null,
      sharedDial: sharedDial,
      international: isInternational
    };
  }

  SHT.world = {
    list: list,
    lookup: lookup,
    normalizeIso: normalizeIso,
    byCalling: byCalling,
    search: search,
    regions: regions,
    parsePhone: parsePhone,
    currencyName: function (code) { return CURRENCY_NAMES[String(code || '').toUpperCase()] || null; },
    currencies: CURRENCY_NAMES,
    count: list.length
  };

  if (typeof module === 'object' && module.exports) module.exports = SHT.world;
})(typeof globalThis !== 'undefined' ? globalThis : this);
