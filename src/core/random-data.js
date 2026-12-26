(function (root) {
  'use strict';

  var OUI = ''
    + '000393 Apple 000A27 Apple 000A95 Apple 001B63 Apple 001E52 Apple 001EC2 Apple 001FF3 Apple '
    + '0021E9 Apple 002312 Apple 002500 Apple 002608 Apple 0026BB Apple 003065 Apple 0050E4 Apple '
    + '0056CD Apple 006171 Apple 006D52 Apple 008865 Apple 00C610 Apple 040CCE Apple 041552 Apple '
    + '041E64 Apple 04489A Apple 0452F3 Apple 045453 Apple 0469F8 Apple 04D3CF Apple 04DB56 Apple '
    + '04E536 Apple 04F13E Apple 04F7E4 Apple 080007 Apple 086698 Apple 086D41 Apple 087045 Apple '
    + '087402 Apple 08BFB8 Apple 0C3021 Apple 0C3E9F Apple 0C4DE9 Apple 0C5101 Apple 0C74C2 Apple '
    + '0C771A Apple 0CBC9F Apple 0CD746 Apple '
    + '0012FB Samsung 001377 Samsung 001599 Samsung 0015B9 Samsung 001632 Samsung 00166B Samsung '
    + '0016DB Samsung 0017C9 Samsung 0017D5 Samsung 0018AF Samsung 001A8A Samsung 001B98 Samsung '
    + '001C43 Samsung 001D25 Samsung 001DF6 Samsung 001E7D Samsung 001EE1 Samsung 001EE2 Samsung '
    + '001FCC Samsung 001FCD Samsung 002119 Samsung 0021D1 Samsung 0021D2 Samsung 002339 Samsung '
    + '00233A Samsung 0023D6 Samsung 0023D7 Samsung 002454 Samsung 002490 Samsung 002491 Samsung '
    + '002538 Samsung 002566 Samsung 002567 Samsung 002637 Samsung 00265D Samsung 00265F Samsung '
    + '08373D Samsung 08D42B Samsung 0C715D Samsung 0C8910 Samsung 10D542 Samsung 1449E0 Samsung '
    + '147740 Samsung 181EB0 Samsung 18227E Samsung 183A2D Samsung 18E2C2 Samsung 1C5A3E Samsung '
    + '0002B3 Intel 000347 Intel 000423 Intel 00055D Intel 000E0C Intel 000E35 Intel '
    + '001111 Intel 0012F0 Intel 001302 Intel 001320 Intel 0013E8 Intel 001500 Intel '
    + '001517 Intel 00166F Intel 001676 Intel 0016EA Intel 0016EB Intel 001708 Intel '
    + '0018DE Intel 0019D1 Intel 0019D2 Intel 001B21 Intel 001B77 Intel 001D09 Intel '
    + '001DE0 Intel 001E64 Intel 001E65 Intel 001E67 Intel 001F3B Intel 001F3C Intel '
    + '00215C Intel 00215D Intel 00216A Intel 00216B Intel 0022FA Intel 0022FB Intel '
    + '002314 Intel 002315 Intel 0024D6 Intel 0024D7 Intel '
    + '001882 Huawei 001E10 Huawei 0022A1 Huawei 00259E Huawei 0034FE Huawei 00464B Huawei '
    + '005A13 Huawei 00664B Huawei 00E0FC Huawei 04B0E7 Huawei 04BD70 Huawei 04C06F Huawei '
    + '04CAED Huawei 04F938 Huawei 0819A6 Huawei 086361 Huawei 087A4C Huawei 0C37DC Huawei '
    + '0C96BF Huawei 104780 Huawei '
    + '001D0F TP-Link 002127 TP-Link 0023CD TP-Link 002586 TP-Link 002719 TP-Link 14CC20 TP-Link '
    + '14CF92 TP-Link 14D64D TP-Link 18A6F7 TP-Link 30B5C2 TP-Link 30DE4B TP-Link 3C46D8 TP-Link '
    + '3C846A TP-Link 40169F TP-Link 50C7BF TP-Link 54C80F TP-Link 6032B1 TP-Link 60E327 TP-Link '
    + '645601 TP-Link 6466B3 TP-Link 6CE873 TP-Link 704F57 TP-Link 74DA88 TP-Link 7C8BCA TP-Link '
    + '8416F9 TP-Link 882593 TP-Link 90F652 TP-Link 98DAC4 TP-Link 9CA615 TP-Link A0F3C1 TP-Link '
    + 'A42BB0 TP-Link AC84C6 TP-Link B04E26 TP-Link B0BE76 TP-Link BC4699 TP-Link C025E9 TP-Link '
    + 'C04A00 TP-Link C4E984 TP-Link D46E0E TP-Link D80D17 TP-Link E894F6 TP-Link EC172F TP-Link '
    + 'F09FC2 TP-Link F4F26D TP-Link F8D111 TP-Link '
    + '009EC8 Xiaomi 0C1DAF Xiaomi 185936 Xiaomi 2047DA Xiaomi 286C07 Xiaomi 34CE00 Xiaomi '
    + '38A4ED Xiaomi 3CBD3E Xiaomi 40313C Xiaomi 4C49E3 Xiaomi 584498 Xiaomi 640980 Xiaomi '
    + '64B473 Xiaomi 68DFDD Xiaomi 742344 Xiaomi 7451BA Xiaomi 7811DC Xiaomi 7C1DD9 Xiaomi '
    + '8CBEBE Xiaomi 9C99A0 Xiaomi ACC1EE Xiaomi B0E235 Xiaomi D4970B Xiaomi F0B429 Xiaomi '
    + 'FC64BA Xiaomi '
    + '001A11 Google 3C5AB4 Google 94EB2C Google F4F5D8 Google F4F5E8 Google A47733 Google '
    + '20DFB9 Google 546009 Google 6CADF8 Google '
    + '00FC8B Amazon 40B4CD Amazon 44650D Amazon 6837E9 Amazon 74C246 Amazon 84D6D0 Amazon '
    + 'F0272D Amazon FCA183 Amazon 0C47C9 Amazon 34D270 Amazon '
    + '000D3A Microsoft 00125A Microsoft 00155D Microsoft 0017FA Microsoft 001DD8 Microsoft '
    + '002248 Microsoft 0025AE Microsoft 281878 Microsoft 3059B7 Microsoft 501AC5 Microsoft '
    + '5882A8 Microsoft 7C1E52 Microsoft 985FD3 Microsoft C83F26 Microsoft '
    + '0013A9 Sony 001A80 Sony 001DBA Sony 0024BE Sony 30F9ED Sony 544249 Sony 78843C Sony '
    + 'FC0FE6 Sony 001C62 LG 001E75 LG 0022A9 LG 002483 LG 0026E2 LG 10F96F LG 2C54CF LG '
    + '58A2B5 LG 6C4008 LG A816B2 LG C4366C LG 000456 Motorola 000A28 Motorola 00128A Motorola '
    + '00149A Motorola 0002EE Nokia 000BE1 Nokia 000EED Nokia 001262 Nokia 0013FD Nokia '
    + '0015A0 Nokia 001842 Nokia 001D3B Nokia '
    + '00000C Cisco 000142 Cisco 000143 Cisco 000163 Cisco 000164 Cisco 000196 Cisco '
    + '000197 Cisco 0001C7 Cisco 0001C9 Cisco 000216 Cisco 000217 Cisco 00023D Cisco '
    + '00024A Cisco 00024B Cisco 00027D Cisco 0002B9 Cisco 0002BA Cisco 0002FC Cisco '
    + '0002FD Cisco 00036B Cisco '
    + '000874 Dell 000BDB Dell 000D56 Dell 000F1F Dell 001143 Dell 001372 Dell 001422 Dell '
    + '0015C5 Dell 00188B Dell 001AA0 Dell 001C23 Dell 001E4F Dell 002170 Dell 00219B Dell '
    + '0023AE Dell 002564 Dell 0026B9 Dell '
    + '000D9D HP 000E7F HP 000F20 HP 001083 HP 001B78 HP 001E0B HP 001F29 HP 002264 HP '
    + '0025B3 HP 002655 HP 00306E HP 1458D0 HP 1CC1DE HP 2C27D7 HP 2C4138 HP 2C44FD HP '
    + '308D99 HP 3464A9 HP 38EAA7 HP 3C4A92 HP '
    + '000C6E ASUS 000EA9 ASUS 0011D8 ASUS 0013D4 ASUS 0015F2 ASUS 001731 ASUS 0018F3 ASUS '
    + '001A92 ASUS 001BFC ASUS 001D60 ASUS 001E8C ASUS 001FC6 ASUS 002215 ASUS 002618 ASUS '
    + '04D4C4 ASUS 04D9F5 ASUS 08606E ASUS 0C9D92 ASUS 107B44 ASUS 10BF48 ASUS 14DAE9 ASUS '
    + '1C872C ASUS 2C56DC ASUS '
    + '000FB5 Netgear 001B2F Netgear 001E2A Netgear 001F33 Netgear 00223F Netgear 0024B2 Netgear '
    + '0026F2 Netgear 0836C9 Netgear 204E7F Netgear 28C68E Netgear 2C3033 Netgear 30469A Netgear '
    + '4494FC Netgear 4C60DE Netgear 6CB0CE Netgear 841B5E Netgear 9C3DCF Netgear A040A0 Netgear '
    + 'A06391 Netgear B07FB9 Netgear C03F0E Netgear C40415 Netgear DCEF09 Netgear E0469A Netgear '
    + 'E091F5 Netgear E4F4C6 Netgear E8FCAF Netgear '
    + '000D88 D-Link 000F3D D-Link 001195 D-Link 001346 D-Link 0015E9 D-Link 00179A D-Link '
    + '00195B D-Link 001B11 D-Link 001CF0 D-Link 001E58 D-Link 0022B0 D-Link 002401 D-Link '
    + '00265A D-Link 0CD502 D-Link 1C7EE5 D-Link 28107B D-Link 3C1E04 D-Link 409BCD D-Link '
    + '5CD998 D-Link 78321B D-Link 84C9B2 D-Link 9094E4 D-Link 9CD643 D-Link B8A386 D-Link '
    + 'C4A81D D-Link CCB255 D-Link F07D68 D-Link FC7516 D-Link '
    + '0015EB ZTE 0019C6 ZTE 002293 ZTE 002512 ZTE 0026ED ZTE 0C1262 ZTE '
    + '000AF7 Broadcom 001018 Broadcom 001BE9 Broadcom 18C086 Broadcom '
    + 'B827EB Raspberry DCA632 Raspberry E45F01 Raspberry '
    + '240AC4 Espressif 30AEA4 Espressif 3C71BF Espressif 5CCF7F Espressif 84F3EB Espressif '
    + 'A020A6 Espressif CC50E3 Espressif DC4F22 Espressif ECFABC Espressif '
    + '0009BF Nintendo 001BEA Nintendo 40D28A Nintendo 58BDA3 Nintendo 5C521E Nintendo '
    + '78A2A0 Nintendo 8CCDE8 Nintendo 98B6E9 Nintendo B8AE6E Nintendo E84ECE Nintendo '
    + '000D4B Roku AC3A7A Roku B0A737 Roku B83E59 Roku C83A6B Roku CC6DA0 Roku D04D2C Roku '
    + 'D83134 Roku DC3A5E Roku 002722 Ubiquiti 0418D6 Ubiquiti 245A4C Ubiquiti 44D9E7 Ubiquiti '
    + '68D79A Ubiquiti 74ACB9 Ubiquiti 788A20 Ubiquiti 802AA8 Ubiquiti B4FBE4 Ubiquiti '
    + 'DC9FDB Ubiquiti C83A35 Tenda 0495E6 Tenda 502B73 Tenda C05627 Tenda '
    + '000048 Seiko-Epson 008077 Brother 000085 Canon 001E8F Canon '
    + '00050F VMware 000C29 VMware 001C14 VMware 005056 VMware 00E04C Realtek';

  var PROVINCE = ''
    + '11 北京市 12 天津市 13 河北省 14 山西省 15 内蒙古自治区 21 辽宁省 22 吉林省 '
    + '23 黑龙江省 31 上海市 32 江苏省 33 浙江省 34 安徽省 35 福建省 36 江西省 37 山东省 '
    + '41 河南省 42 湖北省 43 湖南省 44 广东省 45 广西壮族自治区 46 海南省 50 重庆市 '
    + '51 四川省 52 贵州省 53 云南省 54 西藏自治区 61 陕西省 62 甘肃省 63 青海省 '
    + '64 宁夏回族自治区 65 新疆维吾尔自治区 71 台湾省 81 香港特别行政区 82 澳门特别行政区';

  var REGION = ''
    + '110101 东城区 110102 西城区 110105 朝阳区 110106 丰台区 110107 石景山区 110108 海淀区 110109 门头沟区 110111 房山区 '
    + '110112 通州区 110113 顺义区 110114 昌平区 110115 大兴区 110116 怀柔区 110117 平谷区 110118 密云区 110119 延庆区 '
    + '120101 和平区 120102 河东区 120103 河西区 120104 南开区 120105 河北区 120106 红桥区 120110 东丽区 120111 西青区 '
    + '120112 津南区 120113 北辰区 120114 武清区 120115 宝坻区 120116 滨海新区 120117 宁河区 120118 静海区 120119 蓟州区 '
    + '130100 石家庄市 130200 唐山市 130300 秦皇岛市 130400 邯郸市 130500 邢台市 130600 保定市 130700 张家口市 130800 承德市 '
    + '130900 沧州市 131000 廊坊市 131100 衡水市 140100 太原市 140200 大同市 140300 阳泉市 140400 长治市 140500 晋城市 '
    + '140600 朔州市 140700 晋中市 140800 运城市 140900 忻州市 141000 临汾市 141100 吕梁市 '
    + '150100 呼和浩特市 150200 包头市 150300 乌海市 150400 赤峰市 150500 通辽市 150600 鄂尔多斯市 150700 呼伦贝尔市 '
    + '150800 巴彦淖尔市 150900 乌兰察布市 152200 兴安盟 152500 锡林郭勒盟 152900 阿拉善盟 '
    + '210100 沈阳市 210200 大连市 210300 鞍山市 210400 抚顺市 210500 本溪市 210600 丹东市 210700 锦州市 210800 营口市 '
    + '210900 阜新市 211000 辽阳市 211100 盘锦市 211200 铁岭市 211300 朝阳市 211400 葫芦岛市 '
    + '220100 长春市 220200 吉林市 220300 四平市 220400 辽源市 220500 通化市 220600 白山市 220700 松原市 220800 白城市 '
    + '222400 延边朝鲜族自治州 '
    + '230100 哈尔滨市 230200 齐齐哈尔市 230300 鸡西市 230400 鹤岗市 230500 双鸭山市 230600 大庆市 230700 伊春市 '
    + '230800 佳木斯市 230900 七台河市 231000 牡丹江市 231100 黑河市 231200 绥化市 232700 大兴安岭地区 '
    + '310101 黄浦区 310104 徐汇区 310105 长宁区 310106 静安区 310107 普陀区 310109 虹口区 310110 杨浦区 310112 闵行区 '
    + '310113 宝山区 310114 嘉定区 310115 浦东新区 310116 金山区 310117 松江区 310118 青浦区 310120 奉贤区 310151 崇明区 '
    + '320100 南京市 320200 无锡市 320300 徐州市 320400 常州市 320500 苏州市 320600 南通市 320700 连云港市 320800 淮安市 '
    + '320900 盐城市 321000 扬州市 321100 镇江市 321200 泰州市 321300 宿迁市 '
    + '330100 杭州市 330200 宁波市 330300 温州市 330400 嘉兴市 330500 湖州市 330600 绍兴市 330700 金华市 330800 衢州市 '
    + '330900 舟山市 331000 台州市 331100 丽水市 '
    + '340100 合肥市 340200 芜湖市 340300 蚌埠市 340400 淮南市 340500 马鞍山市 340600 淮北市 340700 铜陵市 340800 安庆市 '
    + '341000 黄山市 341100 滁州市 341200 阜阳市 341300 宿州市 341500 六安市 341600 亳州市 341700 池州市 341800 宣城市 '
    + '350100 福州市 350200 厦门市 350300 莆田市 350400 三明市 350500 泉州市 350600 漳州市 350700 南平市 350800 龙岩市 '
    + '350900 宁德市 '
    + '360100 南昌市 360200 景德镇市 360300 萍乡市 360400 九江市 360500 新余市 360600 鹰潭市 360700 赣州市 360800 吉安市 '
    + '360900 宜春市 361000 抚州市 361100 上饶市 '
    + '370100 济南市 370200 青岛市 370300 淄博市 370400 枣庄市 370500 东营市 370600 烟台市 370700 潍坊市 370800 济宁市 '
    + '370900 泰安市 371000 威海市 371100 日照市 371300 临沂市 371400 德州市 371500 聊城市 371600 滨州市 371700 菏泽市 '
    + '410100 郑州市 410200 开封市 410300 洛阳市 410400 平顶山市 410500 安阳市 410600 鹤壁市 410700 新乡市 410800 焦作市 '
    + '410900 濮阳市 411000 许昌市 411100 漯河市 411200 三门峡市 411300 南阳市 411400 商丘市 411500 信阳市 411600 周口市 '
    + '411700 驻马店市 419001 济源市 '
    + '420100 武汉市 420200 黄石市 420300 十堰市 420500 宜昌市 420600 襄阳市 420700 鄂州市 420800 荆门市 420900 孝感市 '
    + '421000 荆州市 421100 黄冈市 421200 咸宁市 421300 随州市 422800 恩施土家族苗族自治州 429004 仙桃市 429005 潜江市 '
    + '429006 天门市 429021 神农架林区 '
    + '430100 长沙市 430200 株洲市 430300 湘潭市 430400 衡阳市 430500 邵阳市 430600 岳阳市 430700 常德市 430800 张家界市 '
    + '430900 益阳市 431000 郴州市 431100 永州市 431200 怀化市 431300 娄底市 433100 湘西土家族苗族自治州 '
    + '440100 广州市 440200 韶关市 440300 深圳市 440400 珠海市 440500 汕头市 440600 佛山市 440700 江门市 440800 湛江市 '
    + '440900 茂名市 441200 肇庆市 441300 惠州市 441400 梅州市 441500 汕尾市 441600 河源市 441700 阳江市 441800 清远市 '
    + '441900 东莞市 442000 中山市 445100 潮州市 445200 揭阳市 445300 云浮市 '
    + '450100 南宁市 450200 柳州市 450300 桂林市 450400 梧州市 450500 北海市 450600 防城港市 450700 钦州市 450800 贵港市 '
    + '450900 玉林市 451000 百色市 451100 贺州市 451200 河池市 451300 来宾市 451400 崇左市 '
    + '460100 海口市 460200 三亚市 460300 三沙市 460400 儋州市 '
    + '500101 万州区 500102 涪陵区 500103 渝中区 500104 大渡口区 500105 江北区 500106 沙坪坝区 500107 九龙坡区 500108 南岸区 '
    + '500109 北碚区 500110 綦江区 500111 大足区 500112 渝北区 500113 巴南区 500114 黔江区 500115 长寿区 500116 江津区 '
    + '500117 合川区 500118 永川区 500119 南川区 500120 璧山区 500151 铜梁区 500152 潼南区 500153 荣昌区 500154 开州区 '
    + '500155 梁平区 500156 武隆区 '
    + '510100 成都市 510300 自贡市 510400 攀枝花市 510500 泸州市 510600 德阳市 510700 绵阳市 510800 广元市 510900 遂宁市 '
    + '511000 内江市 511100 乐山市 511300 南充市 511400 眉山市 511500 宜宾市 511600 广安市 511700 达州市 511800 雅安市 '
    + '511900 巴中市 512000 资阳市 513200 阿坝藏族羌族自治州 513300 甘孜藏族自治州 513400 凉山彝族自治州 '
    + '520100 贵阳市 520200 六盘水市 520300 遵义市 520400 安顺市 520500 毕节市 520600 铜仁市 '
    + '522300 黔西南布依族苗族自治州 522600 黔东南苗族侗族自治州 522700 黔南布依族苗族自治州 '
    + '530100 昆明市 530300 曲靖市 530400 玉溪市 530500 保山市 530600 昭通市 530700 丽江市 530800 普洱市 530900 临沧市 '
    + '532300 楚雄彝族自治州 532500 红河哈尼族彝族自治州 532600 文山壮族苗族自治州 532800 西双版纳傣族自治州 '
    + '532900 大理白族自治州 533100 德宏傣族景颇族自治州 533300 怒江傈僳族自治州 533400 迪庆藏族自治州 '
    + '540100 拉萨市 540200 日喀则市 540300 昌都市 540400 林芝市 540500 山南市 540600 那曲市 542500 阿里地区 '
    + '610100 西安市 610200 铜川市 610300 宝鸡市 610400 咸阳市 610500 渭南市 610600 延安市 610700 汉中市 610800 榆林市 '
    + '610900 安康市 611000 商洛市 '
    + '620100 兰州市 620200 嘉峪关市 620300 金昌市 620400 白银市 620500 天水市 620600 武威市 620700 张掖市 620800 平凉市 '
    + '620900 酒泉市 621000 庆阳市 621100 定西市 621200 陇南市 622900 临夏回族自治州 623000 甘南藏族自治州 '
    + '630100 西宁市 630200 海东市 632200 海北藏族自治州 632300 黄南藏族自治州 632500 海南藏族自治州 '
    + '632600 果洛藏族自治州 632700 玉树藏族自治州 632800 海西蒙古族藏族自治州 '
    + '640100 银川市 640200 石嘴山市 640300 吴忠市 640400 固原市 640500 中卫市 '
    + '650100 乌鲁木齐市 650200 克拉玛依市 650400 吐鲁番市 650500 哈密市 652300 昌吉回族自治州 '
    + '652700 博尔塔拉蒙古自治州 652800 巴音郭楞蒙古自治州 652900 阿克苏地区 653000 克孜勒苏柯尔克孜自治州 '
    + '653100 喀什地区 653200 和田地区 654000 伊犁哈萨克自治州 654200 塔城地区 654300 阿勒泰地区';

  var STREET = '人民 建设 解放 中山 长江 黄河 和平 新华 文化 光明 复兴 幸福 团结 胜利 青年 育才 学府 科技 工业 迎宾 朝阳 环城 滨江 望江 双拥 龙泉 凤凰 银杏 桂花';

  var STREET_KIND = '路 街 大道 巷';

  var COMPANY_A = 'Northwind Eastgate Summit Silverline Bluepeak Coldwater Northstar Ridgeway Lakeside Granite Redwood Harborview Stonebridge Highfield Westbrook Fairlane Rowantree Ashford Kingsley Sunfield Primrose Ironwood Millbrook Sandhill Brookfield';

  var COMPANY_B = 'Technology Systems Solutions Industries Trading Logistics Consulting Manufacturing Services Holdings Digital Networks Analytics Engineering Ventures Partners Labs Works Group';

  /* 后缀含空格（Co., Ltd.），用 | 分隔，不能按空格切 */
  var COMPANY_C = 'Inc.|LLC|Ltd.|Corp.|Co.|Group|Co., Ltd.';

  var CARD_BRANDS = {
    visa: { name: 'Visa', bins: ['4'], lengths: [16, 13, 19], defaultLength: 16 },
    mastercard: { name: 'Mastercard', bins: ['51', '52', '53', '54', '55', '2221', '2222', '2223', '2224', '2225', '2226', '2227', '2228', '2229', '223', '224', '225', '226', '227', '228', '229', '23', '24', '25', '26', '270', '271', '2720'], lengths: [16], defaultLength: 16 },
    unionpay: { name: 'UnionPay', bins: ['62'], lengths: [16, 17, 18, 19], defaultLength: 19 },
    amex: { name: 'American Express', bins: ['34', '37'], lengths: [15], defaultLength: 15 },
    jcb: { name: 'JCB', bins: ['3528', '3529', '353', '354', '355', '356', '357', '358'], lengths: [16, 17, 18, 19], defaultLength: 16 },
    diners: { name: 'Diners Club', bins: ['30', '36', '38'], lengths: [14], defaultLength: 14 }
  };

  var CARD_ALIAS = {
    visa: 'visa', v: 'visa', '4': 'visa',
    mastercard: 'mastercard', master: 'mastercard', mc: 'mastercard',
    unionpay: 'unionpay', union: 'unionpay', '62': 'unionpay',
    amex: 'amex', 'americanexpress': 'amex', 'american express': 'amex',
    jcb: 'jcb', diners: 'diners', dinersclub: 'diners', 'diners club': 'diners'
  };

  var UA_POOL = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:127.0) Gecko/20100101 Firefox/127.0',
    'Mozilla/5.0 (Linux; Android 14; SM-S9180) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.49(0x18003128) NetType/WIFI Language/zh_CN',
    'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230805.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0.6045.193 Mobile Safari/537.36 MQQBrowser/14.2',
    'Mozilla/5.0 (Linux; U; Android 12; zh-CN; V2134A Build/SP1A.210812.003) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/100.0.4896.58 UCBrowser/15.2.8.1317 Mobile Safari/537.36',
    'Mozilla/5.0 (Linux; Android 13; HarmonyOS; ALN-AL80) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Mobile Safari/537.36 Quark/6.9.1.350',
    'Mozilla/5.0 (Linux; Android 12; M2102K1C) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Mobile Safari/537.36 NewsArticle/8.9.0',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 OPR/111.0.0.0',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Linux; OpenHarmony 4.1; HarmonyOS) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Mobile Safari/537.36'
  ];

  var V4_TEMPLATE = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx';

  var DATASET_FIELDS = ['name', 'nameZh', 'email', 'phone', 'ipv4', 'ipv6', 'mac', 'uuid', 'idCard', 'uscc', 'card', 'date', 'int', 'float', 'bool', 'company', 'address', 'city', 'province'];

  var OUI_MAP = Object.create(null);
  var OUI_KEYS = [];

  (function initOui() {
    var toks = OUI.split(/\s+/);
    for (var i = 0; i + 1 < toks.length; i += 2) {
      var k = toks[i].toUpperCase();
      if (k.length !== 6 || OUI_MAP[k]) continue;
      OUI_MAP[k] = toks[i + 1];
      OUI_KEYS.push(k);
    }
  })();

  var REGION_MAP = Object.create(null);
  var REGION_KEYS = [];
  var PROV_MAP = Object.create(null);

  (function initRegion() {
    var toks = REGION.split(/\s+/);
    for (var i = 0; i + 1 < toks.length; i += 2) {
      REGION_MAP[toks[i]] = toks[i + 1];
      REGION_KEYS.push(toks[i]);
    }
    var ps = PROVINCE.split(/\s+/);
    for (var j = 0; j + 1 < ps.length; j += 2) PROV_MAP[ps[j]] = ps[j + 1];
  })();

  var BRANDS = Object.create(null);
  for (var b = 0; b < 6; b++) {
    var k = ['visa', 'mastercard', 'unionpay', 'amex', 'jcb', 'diners'][b];
    BRANDS[k] = {
      name: CARD_BRANDS[k].name,
      bins: CARD_BRANDS[k].bins.slice(),
      lengths: CARD_BRANDS[k].lengths.slice(),
      defaultLength: CARD_BRANDS[k].defaultLength
    };
  }

  var data = {
    ouiMap: OUI_MAP,
    ouiKeys: OUI_KEYS,
    regionMap: REGION_MAP,
    regionKeys: REGION_KEYS,
    provMap: PROV_MAP,
    street: STREET,
    streetKind: STREET_KIND,
    companyA: COMPANY_A,
    companyB: COMPANY_B,
    companyC: COMPANY_C,
    uaPool: UA_POOL,
    v4Template: V4_TEMPLATE,
    datasetFields: DATASET_FIELDS,
    cardBrands: BRANDS,
    cardAlias: CARD_ALIAS
  };

  root.SHT = root.SHT || {};
  root.SHT.randomData = data;
  if (typeof module === 'object' && module.exports) module.exports = data;
})(typeof globalThis !== 'undefined' ? globalThis : this);
