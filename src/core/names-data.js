(function (root) {
  'use strict';

  var SURN_SINGLE = ''
    + '赵zhao4 钱qian2 孙sun1 李li3 周zhou1 吴wu2 郑zheng4 王wang2 冯feng2 陈chen2 卫wei4 蒋jiang3 沈shen3 韩han2 杨yang2 朱zhu1 '
    + '秦qin2 尤you2 许xu3 何he2 吕lv3 施shi1 张zhang1 孔kong3 曹cao2 严yan2 华hua4 金jin1 魏wei4 陶tao2 姜jiang1 戚qi1 '
    + '谢xie4 邹zou1 喻yu4 柏bai3 水shui3 章zhang1 云yun2 苏su1 潘pan1 葛ge3 范fan4 彭peng2 郎lang2 鲁lu3 韦wei2 昌chang1 '
    + '马ma3 苗miao2 凤feng4 花hua1 方fang1 俞yu2 任ren2 袁yuan2 柳liu3 鲍bao4 史shi3 唐tang2 费fei4 廉lian2 薛xue1 雷lei2 '
    + '贺he4 倪ni2 汤tang1 殷yin1 罗luo2 毕bi4 郝hao3 安an1 常chang2 乐yue4 于yu2 时shi2 傅fu4 皮pi2 卞bian4 齐qi2 '
    + '康kang1 伍wu3 余yu2 元yuan2 卜bu3 顾gu4 孟meng4 平ping2 黄huang2 和he2 穆mu4 萧xiao1 尹yin3 姚yao2 邵shao4 汪wang1 '
    + '祁qi2 毛mao2 禹yu3 狄di2 米mi3 贝bei4 明ming2 计ji4 伏fu2 成cheng2 戴dai4 谈tan2 宋song4 茅mao2 庞pang2 熊xiong2 '
    + '纪ji4 舒shu1 屈qu1 项xiang4 祝zhu4 董dong3 梁liang2 杜du4 阮ruan3 蓝lan2 席xi2 季ji4 麻ma2 强qiang2 贾jia3 路lu4 '
    + '娄lou2 危wei1 江jiang1 童tong2 颜yan2 郭guo1 梅mei2 盛sheng4 林lin2 刁diao1 钟zhong1 徐xu2 邱qiu1 骆luo4 高gao1 夏xia4 '
    + '蔡cai4 田tian2 樊fan2 胡hu2 凌ling2 霍huo4 虞yu2 万wan4 柯ke1 管guan3 卢lu2 莫mo4 房fang2 解xie4 应ying4 宗zong1 '
    + '丁ding1 宣xuan1 邓deng4 郁yu4 单shan4 杭hang2 洪hong2 包bao1 诸zhu1 左zuo3 石shi2 崔cui1 吉ji2 龚gong1 程cheng2 邢xing2 '
    + '裴pei2 陆lu4 荣rong2 翁weng1 羊yang2 惠hui4 甄zhen1 曲qu1 家jia1 封feng1 储chu3 靳jin4 松song1 井jing3 段duan4 富fu4 '
    + '巫wu1 乌wu1 焦jiao1 巴ba1 弓gong1 牧mu4 山shan1 谷gu3 车che1 侯hou2 全quan2 班ban1 仰yang3 秋qiu1 仲zhong4 伊yi1 '
    + '宫gong1 宁ning4 仇qiu2 甘gan1 厉li4 戎rong2 祖zu3 武wu3 符fu2 刘liu2 景jing3 詹zhan1 束shu4 龙long2 叶ye4 幸xing4 '
    + '司si1 黎li2 薄bao2 印yin4 宿su4 白bai2 怀huai2 蒲pu2 从cong2 索suo3 咸xian2 赖lai4 卓zhuo2 屠tu2 蒙meng2 池chi2 '
    + '乔qiao2 苍cang1 双shuang1 闻wen2 党dang3 翟zhai2 谭tan2 劳lao2 姬ji1 申shen1 扶fu2 堵du3 冉ran3 宰zai3 雍yong1 桑sang1 '
    + '桂gui4 牛niu2 寿shou4 通tong1 边bian1 燕yan4 浦pu3 尚shang4 农nong2 温wen1 别bie2 庄zhuang1 柴chai2 阎yan2 充chong1 慕mu4 '
    + '连lian2 茹ru2 艾ai4 鱼yu2 容rong2 向xiang4 古gu3 易yi4 慎shen4 戈ge1 廖liao4 终zhong1 居ju1 衡heng2 步bu4 都du1 '
    + '耿geng3 满man3 弘hong2 匡kuang1 国guo2 文wen2 寇kou4 广guang3 禄lu4 东dong1 欧ou1 沃wo4 利li4 蔚wei4 越yue4 隆long2 '
    + '师shi1 巩gong3 聂nie4 融rong2 冷leng3 辛xin1 那na1 简jian3 饶rao2 曾zeng1 沙sha1 养yang3 须xu1 丰feng1 巢chao2 关guan1 '
    + '相xiang1 查zha1 后hou4 荆jing1 红hong2 游you2 权quan2 益yi4 桓huan2 苟gou3 苑yuan4 汲ji2 鄂e4 蓬peng2 糜mi2 蓟ji4 '
    + '泉quan2 战zhan4 铁tie3 银yin2 鹿lu4 商shang1 楚chu3';

  var SURN_COMPOUND = ''
    + '欧ou1阳yang2 上shang4官guan1 司si1马ma3 诸zhu1葛ge3 东dong1方fang1 独du2孤gu1 南nan2宫gong1 夏xia4侯hou2 '
    + '皇huang2甫fu3 尉yu4迟chi2 公gong1羊yang2 赫he4连lian2 宗zong1政zheng4 公gong1冶ye3 太tai4叔shu1 申shen1屠tu2 '
    + '公gong1孙sun1 慕mu4容rong2 仲zhong4孙sun1 钟zhong1离li2 长zhang3孙sun1 宇yu3文wen2 司si1徒tu2 鲜xian1于yu2 '
    + '司si1空kong1 子zi3车che1 司si1寇kou4 巫wu1马ma3 公gong1西xi1 乐yue4正zheng4 宰zai3父fu4 谷gu3梁liang2 '
    + '拓tuo4跋ba2 夹jia2谷gu3 轩xuan1辕yuan2 令ling4狐hu2 段duan4干gan1 百bai3里li3 呼hu1延yan2 东dong1郭guo1 '
    + '南nan2门men2 羊yang2舌she2 微wei1生sheng1 梁liang2丘qiu1 左zuo3丘qiu1 西xi1门men2 第di4五wu3 南nan2荣rong2 '
    + '东dong1里li3 公gong1乘cheng2 端duan1木mu4 太tai4史shi3 闻wen2人ren2 即ji2墨mo4 公gong1输shu1 王wang2孙sun1 '
    + '叔shu1孙sun1 淳chun2于yu2 成cheng2公gong1 东dong1门men2 东dong1野ye3 完wan2颜yan2 申shen1公gong1 公gong1叔shu1 '
    + '季ji4孙sun1 子zi3桑sang1 洛luo4史shi3 南nan2野ye3';

  var GIVEN_MALE = ''
    + '伟wei3 刚gang1 勇yong3 毅yi4 俊jun4 峰feng1 强qiang2 军jun1 平ping2 保bao3 东dong1 文wen2 辉hui1 力li4 明ming2 永yong3 '
    + '健jian4 世shi4 广guang3 志zhi4 义yi4 兴xing1 良liang2 海hai3 山shan1 仁ren2 波bo1 宁ning4 贵gui4 福fu2 生sheng1 龙long2 '
    + '元yuan2 全quan2 国guo2 胜sheng4 学xue2 祥xiang2 才cai2 发fa1 武wu3 新xin1 利li4 清qing1 飞fei1 彬bin1 富fu4 顺shun4 '
    + '信xin4 杰jie2 涛tao1 昌chang1 成cheng2 康kang1 星xing1 光guang1 天tian1 达da2 安an1 岩yan2 中zhong1 茂mao4 进jin4 林lin2 '
    + '有you3 坚jian1 和he2 彪biao1 博bo2 诚cheng2 先xian1 敬jing4 震zhen4 振zhen4 壮zhuang4 会hui4 思si1 群qun2 豪hao2 心xin1 '
    + '邦bang1 承cheng2 绍shao4 功gong1 松song1 善shan4 厚hou4 庆qing4 磊lei3 民min2 友you3 裕yu4 河he2 哲zhe2 江jiang1 超chao1 '
    + '浩hao4 亮liang4 政zheng4 谦qian1 亨heng1 奇qi2 固gu4 之zhi1 轮lun2 翰han4 朗lang3 伯bo2 宏hong2 鸣ming2 朋peng2 斌bin1 '
    + '栋dong4 维wei2 启qi3 克ke4 伦lun2 翔xiang2 旭xu4 鹏peng2 泽ze2 晨chen2 辰chen2 士shi4 致zhi4 树shu4 炎yan2 德de2 '
    + '行xing2 泰tai4 盛sheng4 雄xiong2 钧jun1 冠guan1 策ce4 腾teng2 风feng1 航hang2 弘hong2 轩xuan1 宇yu3 墨mo4 然ran2 远yuan3 '
    + '铭ming2 锐rui4 岳yue4 巍wei1 铁tie3 钢gang1 骏jun4 鹤he4 拓tuo4 翌yi4 炯jiong3 烁shuo4 楷kai3 桓huan2 桐tong2 洛luo4 '
    + '源yuan2 灿can4 焕huan4 瞻zhan1 朝chao2 澈che4 城cheng2 川chuan1 春chun1 淳chun2 慈ci2 聪cong1 大da4 代dai4 丹dan1 登deng1 '
    + '迪di2 典dian3 端duan1 方fang1 丰feng1 锋feng1 甫fu3 高gao1 戈ge1 耿geng3 巩gong3 涵han2 禾he2 赫he4 恒heng2 衡heng2 '
    + '洪hong2 鸿hong2 华hua4 煌huang2 基ji1 吉ji2 集ji2 纪ji4 继ji4 加jia1 佳jia1 家jia1 嘉jia1 建jian4 金jin1 津jin1 '
    + '锦jin3 劲jin4 京jing1 景jing3 靖jing4 九jiu3 举ju3 巨ju4 开kai1 凯kai3 科ke1 宽kuan1 坤kun1 昆kun1 来lai2 乐yue4 '
    + '雷lei2 礼li3 理li3 立li4 霖lin2 灵ling2 凌ling2 岭ling3 隆long2 禄lu4 路lu4 律lv4 马ma3 满man3 梅mei2 美mei3 '
    + '蒙meng2 孟meng4 敏min3 木mu4 牧mu4 能neng2 年nian2 农nong2 培pei2 沛pei4 坡po1 朴pu3 齐qi2 千qian1 乾qian2 乔qiao2 '
    + '钦qin1 勤qin2 青qing1 秋qiu1 泉quan2 任ren2 日ri4 荣rong2 容rong2 瑞rui4 润run4 若ruo4 上shang4 尚shang4 韶shao2 少shao3 '
    + '申shen1 深shen1 声sheng1 圣sheng4 诗shi1 石shi2 时shi2 实shi2 仕shi4 守shou3 书shu1 舒shu1 硕shuo4 颂song4 苏su1 素su4 '
    + '穗sui4 堂tang2 田tian2 庭ting2 同tong2 彤tong2 图tu2 团tuan2 万wan4 旺wang4 望wang4 纬wei3 卫wei4 闻wen2 西xi1 希xi1 '
    + '熙xi1 喜xi3 贤xian2 显xian3 献xian4 相xiang1 向xiang4 晓xiao3 孝xiao4 修xiu1 秀xiu4 需xu1 宣xuan1 雪xue3 勋xun1 研yan2 '
    + '言yan2 严yan2 阳yang2 洋yang2 耀yao4 业ye4 一yi1 依yi1 仪yi2 宜yi2 益yi4 逸yi4 银yin2 英ying1 应ying4 用yong4 '
    + '于yu2 余yu2 羽yu3 雨yu3 玉yu4 育yu4 悦yue4 越yue4 云yun2 允yun3 运yun4 增zeng1 展zhan3 章zhang1 昭zhao1 镇zhen4 '
    + '正zheng4 直zhi2 治zhi4 智zhi4 忠zhong1 钟zhong1 众zhong4 舟zhou1 周zhou1 洲zhou1 竹zhu2 柱zhu4 准zhun3 卓zhuo2 子zi3 宗zong1 '
    + '祖zu3 佐zuo3';

  var GIVEN_FEMALE = ''
    + '芳fang1 娜na4 秀xiu4 英ying1 敏min3 静jing4 丽li4 娟juan1 艳yan4 燕yan4 玲ling2 桂gui4 兰lan2 凤feng4 洁jie2 梅mei2 '
    + '琳lin2 素su4 云yun2 莲lian2 真zhen1 环huan2 雪xue3 荣rong2 爱ai4 妹mei4 霞xia2 香xiang1 月yue4 瑞rui4 凡fan2 佳jia1 '
    + '嘉jia1 琼qiong2 勤qin2 珍zhen1 贞zhen1 莉li4 叶ye4 晶jing1 秋qiu1 珊shan1 莎sha1 锦jin3 青qing1 婉wan3 颖ying3 露lu4 '
    + '瑶yao2 雁yan4 仪yi2 荷he2 丹dan1 蓉rong2 眉mei2 君jun1 琴qin2 蕊rui3 梦meng4 苑yuan4 韵yun4 园yuan2 艺yi4 咏yong3 '
    + '卿qing1 聪cong1 澜lan2 纯chun2 悦yue4 昭zhao1 冰bing1 爽shuang3 羽yu3 希xi1 欣xin1 飘piao1 育yu4 柔rou2 竹zhu2 凝ning2 '
    + '晓xiao3 欢huan1 霄xiao1 枫feng1 菲fei1 寒han2 伊yi1 亚ya4 宜yi2 可ke3 姬ji1 舒shu1 影ying3 荔li4 枝zhi1 彤tong2 '
    + '芯xin1 溪xi1 澄cheng2 瞳tong2 妮ni1 雅ya3 萌meng2 蕾lei3 曼man4 棠tang2 梧wu2 汐xi1 抒shu1 蕴yun4 樱ying1 沁qin4 '
    + '渝yu2 黎li2 熙xi1 晴qing2 暖nuan3 俏qiao4 萍ping2 娥e2 慧hui4 巧qiao3 美mei3 淑shu1 惠hui4 珠zhu1 翠cui4 玉yu4 '
    + '喜xi3 苗miao2 菊ju2 茹ru2 芬fen1 花hua1 芝zhi1 苇wei3 霜shuang1 莹ying2 娇jiao1 媚mei4 红hong2 彩cai3 童tong2 伶ling2 '
    + '仙xian1 佩pei4 桃tao2 温wen1 俊jun4 宝bao3 粉fen3 妙miao4 妖yao1 慎shen4 恬tian2 愉yu2 乐yue4 甜tian2 好hao3 灵ling2 '
    + '锐rui4 智zhi4 才cai2 文wen2 诗shi1 词ci2 歌ge1 舞wu3 画hua4 书shu1 墨mo4 笔bi3 砚yan4 瑟se4 笛di2 鼓gu3 '
    + '钟zhong1 铃ling2 金jin1 银yin2 亮liang4 明ming2 光guang1 虹hong2 雾wu4 雨yu3 泉quan2 河he2 海hai3 江jiang1 湖hu2 波bo1 '
    + '浪lang4 清qing1 净jing4 白bai2 碧bi4 蓝lan2 紫zi3 绿lv4 黄huang2 橙cheng2 朱zhu1 芽ya2 根gen1 果guo3 实shi2 穗sui4 '
    + '禾he2 麦mai4 稻dao4 豆dou4 瓜gua1 杏xing4';

  var GIVEN_NEUTRAL = ''
    + '子zi3 宇yu3 轩xuan1 然ran2 嘉jia1 思si1 雨yu3 霖lin2 涵han2 清qing1 辰chen2 逸yi4 晨chen2 安an1 可ke3 一yi1 '
    + '天tian1 心xin1 明ming2 若ruo4 言yan2 亦yi4 熙xi1 和he2 宁ning4 之zhi1 以yi3 元yuan2 中zhong1 正zheng4 平ping2 生sheng1 '
    + '立li4 成cheng2 至zhi4 同tong2 名ming2 善shan4 圆yuan2 堂tang2 声sheng1 大da4 好hao3 如ru2 始shi3 宣xuan1 家jia1 容rong2 '
    + '山shan1 峰feng1 川chuan1 州zhou1 常chang2 年nian2 广guang3 庆qing4 康kang1 建jian4 开kai1 弘hong2 强qiang2 德de2 行xing2 时shi2 '
    + '泰tai4 盛sheng4 星xing1 光guang1 达da2 岩yan2 茂mao4 林lin2 有you3 坚jian1 博bo2 诚cheng2 震zhen4 振zhen4 豪hao2 邦bang1 '
    + '承cheng2 绍shao4 功gong1 厚hou4 磊lei3 民min2 友you3 裕yu4 河he2 哲zhe2 江jiang1 浩hao4 亮liang4 政zheng4 谦qian1 亨heng1 '
    + '奇qi2 固gu4 轮lun2 翰han4 朗lang3 伯bo2 宏hong2 鸣ming2 朋peng2 斌bin1 栋dong4 维wei2 启qi3 克ke4 伦lun2 翔xiang2 '
    + '旭xu4 鹏peng2 泽ze2 士shi4 致zhi4 树shu4 炎yan2 雄xiong2 钧jun1 冠guan1 策ce4 腾teng2 风feng1 航hang2 岳yue4 巍wei1 '
    + '铁tie3 钢gang1 骏jun4 鹤he4 拓tuo4 翌yi4 炯jiong3 烁shuo4 楷kai3 桓huan2 桐tong2 溪xi1 澄cheng2 雅ya3 萌meng2 蕾lei3 '
    + '渝yu2 湛zhan4 澈che4 洛luo4 源yuan2 灿can4 焕huan4 瞻zhan1 禾he2 穗sui4 简jian3 绎yi4 绥sui2 曼man4 暮mu4 云yun2 '
    + '雷lei2 电dian4 雪xue3 霜shuang1 露lu4 霞xia2 虹hong2 谷gu3 海hai3 湖hu2 泉quan2 潭tan2 渊yuan1 波bo1 澜lan2 潮chao2 '
    + '汐xi1 浦pu3 汀ting1 洲zhou1 岸an4 岛dao3 屿yu3 岭ling3 石shi2 玉yu4 金jin1 银yin2 铜tong2 木mu4 森sen1 松song1 '
    + '柏bai3 竹zhu2 梅mei2 兰lan2 菊ju2 荷he2 莲lian2 桃tao2 李li3 杏xing4 枫feng1 檀tan2 枝zhi1 叶ye4 花hua1 蕊rui3 '
    + '苗miao2 芽ya2 米mi3 麦mai4 豆dou4 蓉rong2 蕴yun4 苹ping2 药yao4 苏su1 蓝lan2 紫zi3 红hong2 青qing1 碧bi4 丹dan1 '
    + '彤tong2 素su4 白bai2 玄xuan2 黄huang2 绿lv4 彩cai3 辉hui1 映ying4 昭zhao1 晓xiao3 曙shu3 暖nuan3 晴qing2 景jing3';

  var EN_MALE = ''
    + 'James,John,Robert,Michael,William,David,Richard,Joseph,Thomas,Charles,'
    + 'Christopher,Daniel,Matthew,Anthony,Mark,Donald,Steven,Paul,Andrew,Joshua,'
    + 'Kenneth,Kevin,Brian,George,Timothy,Ronald,Edward,Jason,Jeffrey,Ryan,'
    + 'Jacob,Gary,Nicholas,Eric,Jonathan,Stephen,Larry,Justin,Scott,Brandon,'
    + 'Benjamin,Samuel,Gregory,Alexander,Frank,Patrick,Raymond,Jack,Dennis,Jerry,'
    + 'Tyler,Aaron,Jose,Adam,Henry,Nathan,Douglas,Zachary,Peter,Kyle,'
    + 'Walter,Ethan,Jeremy,Harold,Keith,Christian,Roger,Noah,Gerald,Carl,'
    + 'Terry,Sean,Austin,Arthur,Lawrence,Jesse,Dylan,Bryan,Jordan,Billy,'
    + 'Bruce,Albert,Willie,Gabriel,Logan,Alan,Juan,Wayne,Roy,Ralph,'
    + 'Randy,Eugene,Vincent,Russell,Elijah,Louis,Bobby,Philip,Johnny,Bradley,'
    + 'Mason,Chris,Isaac,Oscar,Owen,Lucas,Leo,Miles,Connor,Cameron,'
    + 'Hunter,Ian,Carlos,Luis,Diego,Jorge,Miguel,Ricardo,Fernando,Sergio,'
    + 'Pablo,Andres,Marcos,Alejandro,Marco,Antonio,Giovanni,Luca,Matteo,Andrei,'
    + 'Dmitri,Nikolai,Ivan,Viktor,Ahmed,Omar,Karim,Yusuf,Hassan,Kenji,'
    + 'Hiroshi,Takeshi,Wei,Ming,Jun,Hao,Feng,Arjun,Rahul,Sanjay,'
    + 'Vikram,Ravi,Amit,Deepak,Simon,Oliver,Harry,Alfie,Freddie,Theo,'
    + 'Archie,Toby,Rory,Callum,Fraser,Aiden,Jonah,Caleb,Felix,Hugo,'
    + 'Max,Nico,Emil,Soren,Lars,Anders,Johan,Erik,Adrian,Alex,'
    + 'Alfred,Allen,Alvin,Andre,Angelo,Anton,Archer,Arlo,Asher,Atticus,'
    + 'August,Axel,Barnaby,Barrett,Baxter,Beckett,Benedict,Bennett,Bernard,Braden,'
    + 'Brady,Brendan,Brent,Brett,Brock,Brody,Brooks,Bruno,Bryce,Bryson,'
    + 'Byron,Cade,Callan,Calvin,Carson,Carter,Casey,Casper,Cedric,Chandler,'
    + 'Chase,Clark,Clayton,Cody,Colby,Colin,Conner,Conrad,Cooper,Corbin,'
    + 'Corey,Cory,Craig,Curtis,Cyrus,Dale,Dallas,Dalton,Damian,Damon,'
    + 'Dane,Dante,Darius,Darren,Dean,Declan,Derek,Derrick,Desmond,Devin,'
    + 'Devon,Dexter,Dominic,Donovan,Dorian,Doug,Drake,Drew,Dustin,Dwight,'
    + 'Earl,Eddie,Edgar,Edmund,Edwin,Elias,Elliot,Ellis,Emmett,Emory,'
    + 'Enzo,Ernest,Esteban,Evan,Ezra,Fabian,Fergus,Finley,Finn,Fletcher,'
    + 'Forrest,Francis,Franklin,Fred,Frederick,Gage,Galen,Garrett,Gavin,Geoffrey,'
    + 'Gideon,Gilbert,Giles,Glenn,Gordon,Grady,Graham,Grant,Grayson,Greg,'
    + 'Guy,Hank,Harlan,Harley,Harrison,Harvey,Hayden,Heath,Hector,Herbert,'
    + 'Holden,Hollis,Homer,Howard,Hudson,Hugh,Humberto,Ignacio,Isaiah,Ismael,'
    + 'Jackson,Jaden,Jalen,Jamal,Jared,Jasper,Javier,Jax,Jeremiah,Jerome,'
    + 'Jonas,Julian,Julius,Kai,Kaleb,Kane,Keegan,Ken,Kendall,Kent,'
    + 'Kian,Kieran,Kirk,Knox,Kurt,Lance,Landon,Lane,Layton,Leandro,'
    + 'Leif,Lennox,Leon,Leonard,Leonardo,Leroy,Levi,Lincoln,Lionel,Lloyd,'
    + 'Lorenzo,Lucian,Luke,Lyle,Malachi,Malcolm,Marcus,Mario,Marvin,Maurice,'
    + 'Maxwell,Melvin,Micah,Milo,Mitchell,Moses,Murphy,Myles,Nash,Nathaniel,'
    + 'Neal,Neil,Nelson,Noel,Nolan,Norman,Odin,Orion,Orlando,Otto,'
    + 'Paolo,Patton,Paxton,Pedro,Percy,Perry,Phoenix,Pierce,Porter,Preston,'
    + 'Quentin,Quincy,Quinn,Rafael,Ramon,Randall,Raphael,Raul,Ray,Reece,'
    + 'Reed,Reese,Reginald,Rex,Rhys,Rick,Ricky,Riley,River,Rocco,'
    + 'Rodney,Rodrigo,Roland,Roman,Ronan,Ross,Rowan,Ruben,Rudolph,Rusty,'
    + 'Sage,Salvador,Samson,Santiago,Saul,Seamus,Sebastian,Seth,Shane,Shaun,'
    + 'Sheldon,Sidney,Silas,Solomon,Spencer,Stanley,Sterling,Stewart,Stone,Stuart,'
    + 'Sullivan,Sylvester,Tanner,Tate,Ted,Terrence,Thaddeus,Theodore,Tiago,Tobias,'
    + 'Todd,Tomas,Trace,Travis,Trent,Trevor,Tristan,Troy,Tucker,Tyrone,'
    + 'Ulysses,Valentino,Vance,Vaughn,Vernon,Victor,Virgil,Wallace,Warren,Wendell,'
    + 'Wesley,Weston,Wilder,Willard,Wilson,Winston,Wyatt,Xander,Xavier,Zachariah,'
    + 'Zane,Zion';


  var EN_FEMALE = ''
    + 'Mary,Patricia,Jennifer,Linda,Elizabeth,Barbara,Susan,Jessica,Sarah,Karen,'
    + 'Lisa,Nancy,Betty,Margaret,Sandra,Ashley,Kimberly,Emily,Donna,Michelle,'
    + 'Carol,Amanda,Dorothy,Melissa,Deborah,Stephanie,Rebecca,Sharon,Laura,Cynthia,'
    + 'Kathleen,Amy,Shirley,Angela,Helen,Anna,Brenda,Pamela,Nicole,Samantha,'
    + 'Katherine,Emma,Ruth,Christine,Catherine,Debra,Rachel,Carolyn,Janet,Virginia,'
    + 'Maria,Heather,Diane,Julie,Joyce,Victoria,Kelly,Christina,Joan,Evelyn,'
    + 'Lauren,Judith,Megan,Cheryl,Andrea,Hannah,Martha,Jacqueline,Frances,Gloria,'
    + 'Ann,Teresa,Kathryn,Sara,Janice,Jean,Alice,Madison,Doris,Abigail,'
    + 'Julia,Judy,Grace,Denise,Amber,Marilyn,Beverly,Danielle,Theresa,Sophia,'
    + 'Marie,Diana,Brittany,Natalie,Isabella,Charlotte,Amelia,Mia,Harper,Ella,'
    + 'Avery,Chloe,Sofia,Zoe,Lily,Nora,Aria,Luna,Layla,Riley,'
    + 'Penelope,Aubrey,Scarlett,Audrey,Claire,Violet,Stella,Aurora,Hazel,Bella,'
    + 'Lucy,Clara,Ivy,Sadie,Eva,Adeline,Naomi,Ruby,Isabel,Valentina,'
    + 'Eliana,Sienna,Lucia,Martina,Chiara,Giulia,Francesca,Elena,Natalia,Olga,'
    + 'Irina,Katya,Svetlana,Yuki,Sakura,Mei,Ling,Ananya,Priya,Divya,'
    + 'Neha,Kavya,Amara,Nia,Piper,Maya,Leah,Anya,Freya,Isla,'
    + 'Eilidh,Morag,Sinead,Niamh,Aoife,Saoirse,Imogen,Harriet,Beatrix,Cecily,'
    + 'Rosalind,Sylvia,Nadia,Petra,Ilse,Grete,Astrid,Signe,Abby,Adaline,'
    + 'Adelaide,Adriana,Adrienne,Aileen,Aimee,Alana,Alba,Alexa,Alexandra,Alexia,'
    + 'Alina,Alison,Allyson,Alma,Alondra,Amalia,Amberly,Amelie,Amira,Amya,'
    + 'Ana,Anastasia,Angel,Angelica,Angelina,Anita,Anja,Annabel,Annabelle,Annette,'
    + 'Ansley,Antonia,Arabella,Arden,Ariana,Arianna,Ariel,Arielle,Arlene,Ashlyn,'
    + 'Ashlynn,Asia,Aspen,Athena,Aubree,Aubrie,Audra,Ava,Avalon,Averie,'
    + 'Aviva,Azalea,Beatrice,Belinda,Belle,Bernadette,Beth,Bethany,Betsy,Bettina,'
    + 'Bianca,Blair,Blanca,Blanche,Bonnie,Brenna,Bria,Briana,Brianna,Bridget,'
    + 'Brielle,Bristol,Brooke,Brooklyn,Brynn,Cadence,Caitlin,Caitlyn,Callie,Camila,'
    + 'Camille,Candace,Candice,Cara,Caren,Carina,Carla,Carlie,Carmen,Caroline,'
    + 'Casey,Cassandra,Cassidy,Catalina,Cecelia,Cecilia,Celine,Chandra,Charity,Charlene,'
    + 'Charlie,Charmaine,Chelsea,Cherie,Cherry,Cheyenne,Christa,Christen,Christi,Christiana,'
    + 'Christie,Ciara,Cindy,Clarice,Claudia,Clementine,Cleo,Colette,Colleen,Connie,'
    + 'Constance,Cora,Coral,Coraline,Courtney,Crystal,Dahlia,Daisy,Dakota,Dalia,'
    + 'Dana,Danica,Daniela,Daniella,Daphne,Dara,Darcy,Daria,Darla,Darlene,'
    + 'Dawn,Deana,Debbie,December,Delia,Della,Delphine,Demetria,Demi,Dena,'
    + 'Desiree,Diamond,Dianna,Dolores,Dominique,Dora,Dorcas,Doreen,Dulce,Eden,'
    + 'Edith,Eileen,Elaine,Eleanor,Elisa,Elise,Eliza,Elle,Ellen,Ellie,'
    + 'Eloise,Elsa,Elsie,Ember,Emelia,Emerson,Emilia,Emmalyn,Erica,Erika,'
    + 'Erin,Esme,Esperanza,Estelle,Esther,Ethel,Etta,Eugenia,Eunice,Evangeline,'
    + 'Eve,Everly,Faith,Fannie,Farah,Fatima,Faye,Felicia,Felicity,Fern,'
    + 'Fiona,Flor,Flora,Florence,Gabriela,Gabrielle,Gail,Gemma,Genevieve,Georgia,'
    + 'Georgette,Georgina,Geraldine,Gianna,Gilda,Gillian,Gina,Ginger,Giselle,Gladys,'
    + 'Glenna,Gracie,Greer,Greta,Gretchen,Guinevere,Gwen,Gwendolyn,Hailey,Haley,'
    + 'Hallie,Hana,Hanna,Harley,Hattie,Haven,Heidi,Helena,Henrietta,Hillary,'
    + 'Hollie,Holly,Honey,Hope,Imani,India,Inez,Irene,Iris,Isabela,'
    + 'Isabelle,Jacinta,Jade,Jaime,Jamie,Jan,Jana,Jane,Janelle,Janie,'
    + 'Janine,Jasmine,Jayla,Jeanette,Jeanne,Jemima,Jenna,Jenny,Jerilyn,Jessie,'
    + 'Jewel,Jill,Jillian,Joanna,Joanne,Jocelyn,Jodie,Johanna,Jolene,Jordan,'
    + 'Josefina,Josephine,Joy,Juanita,Juliana,Julianne,Juliet,Juliette,June,Justine,'
    + 'Kaitlyn,Kali,Kallie,Kara,Karina,Karla,Katarina,Kate,Katelyn,Katharine,'
    + 'Kathy,Katie,Katrina,Kay,Kayla,Kaylee,Keira,Kelsey,Kendra,Kerry,'
    + 'Kiera,Kira,Kirsten,Kitty,Kristen,Kristi,Kristin,Kristina,Krystal,Kylie,'
    + 'Lacey,Lacy,Lana,Laney,Lara,Larissa,Laurel,Laurie,Lavender,Leanne,'
    + 'Lee,Lena,Leona,Leonora,Leslie,Lexi,Lia,Liana,Lila,Lilian,'
    + 'Liliana,Lillian,Lillie,Lina,Lindsay,Lindsey,Livia,Liz,Liza,Lizzie,'
    + 'Lois,Lola,Lorraine,Lorelei,Lorena,Lori,Lottie,Louisa,Louise,Lucille,'
    + 'Lucinda,Luisa,Lulu,Luz,Lydia,Lyla,Lynn,Lynne,Mabel,Madeline,'
    + 'Madelyn,Madisyn,Mae,Maggie,Maia,Maisy,Malia,Mandy,Mara,Marcia,'
    + 'Margarita,Margery,Margie,Mari,Mariah,Mariam,Marian,Marianne,Maribel,Marina,'
    + 'Mario,Marion,Marisa,Marisol,Marissa,Marjorie,Marlene,Marva,Maryann,Mattie,'
    + 'Maude,Mavis,Maxine,Mckenna,Mckenzie,Meghan,Melanie,Melinda,Melody,Melvina,'
    + 'Mercedes,Meredith,Mika,Mildred,Miley,Milena,Millie,Mina,Mindy,Minerva,'
    + 'Miranda,Miriam,Misty,Mitzi,Molly,Mona,Monica,Monique,Morgan,Muriel,'
    + 'Myra,Myrtle,Nadine,Natasha,Nell,Nellie,Nena,Neva,Nichelle,Nikki,'
    + 'Nina,Noelle,Noreen,Norma,Nova,Novella,Nydia,Olive,Olivia,Opal,'
    + 'Ophelia,Paige,Paisley,Paloma,Pandora,Pansy,Patience,Paula,Paulette,Pauline,'
    + 'Pearl,Peggy,Penny,Perla,Phoebe,Phyllis,Polly,Precious,Presley,Primrose,'
    + 'Priscilla,Quinn,Raelynn,Rain,Regina,Regan,Reina,Renee,Reva,Rhea,'
    + 'Rhoda,Rita,Roberta,Robin,Rochelle,Rosa,Rosalie,Rosalyn,Rose,Rosemary,'
    + 'Rosie,Rowan,Roxanne,Rylee,Sabina,Sabrina,Sage,Salma,Samara,Sandy,'
    + 'Sasha,Savanna,Savannah,Selena,Selina,Serena,Serenity,Shannon,Shawna,Sheila,'
    + 'Shelby,Shelley,Sheri,Sherry,Sierra,Silvia,Skye,Sloane,Sonia,Sophie,'
    + 'Stacey,Stacy,Summer,Susanna,Suzanne,Sybil,Tabitha,Talia,Tamara,Tami,'
    + 'Tammy,Tanya,Tara,Tasha,Tatum,Taylor,Terri,Terry,Tessa,Thea,'
    + 'Thelma,Thomasina,Tia,Tiffany,Tilly,Tina,Toni,Tracy,Trisha,Trista,'
    + 'Trudy,Ursula,Valerie,Vanessa,Vera,Verity,Verna,Veronica,Vicki,Vickie,'
    + 'Vicky,Vida,Viola,Vivian,Viviana,Wanda,Wendy,Whitney,Willa,Willow,'
    + 'Wilma,Winifred,Winnie,Yasmin,Yvette,Yvonne,Zara,Zelda';

  var EN_LAST = ''
    + 'Smith,Johnson,Williams,Brown,Jones,Garcia,Miller,Davis,Rodriguez,Martinez,'
    + 'Hernandez,Lopez,Gonzalez,Wilson,Anderson,Thomas,Taylor,Moore,Jackson,Martin,'
    + 'Lee,Perez,Thompson,White,Harris,Sanchez,Clark,Ramirez,Lewis,Robinson,'
    + 'Walker,Young,Allen,King,Wright,Scott,Torres,Nguyen,Hill,Flores,'
    + 'Green,Adams,Nelson,Baker,Hall,Rivera,Campbell,Mitchell,Carter,Roberts,'
    + 'Gomez,Phillips,Evans,Turner,Diaz,Parker,Cruz,Edwards,Collins,Reyes,'
    + 'Stewart,Morris,Morales,Murphy,Cook,Rogers,Gutierrez,Ortiz,Morgan,Cooper,'
    + 'Peterson,Bailey,Reed,Kelly,Howard,Ramos,Kim,Cox,Ward,Richardson,'
    + 'Watson,Brooks,Chavez,Wood,James,Bennett,Gray,Mendoza,Ruiz,Hughes,'
    + 'Price,Alvarez,Castillo,Sanders,Patel,Myers,Long,Ross,Foster,Jimenez,'
    + 'Powell,Jenkins,Perry,Russell,Sullivan,Bell,Coleman,Butler,Henderson,Barnes,'
    + 'Gonzales,Fisher,Vasquez,Simmons,Romero,Jordan,Patterson,Alexander,Hamilton,Graham,'
    + 'Reynolds,Griffin,Wallace,Moreno,West,Cole,Hayes,Bryant,Herrera,Gibson,'
    + 'Ellis,Tran,Medina,Aguilar,Stevens,Murray,Ford,Castro,Marshall,Owens,'
    + 'Harrison,Fernandez,Woods,Washington,Kennedy,Wells,Vargas,Henry,Chen,Freeman,'
    + 'Webb,Tucker,Guzman,Burns,Crawford,Olson,Simpson,Porter,Hunter,Gordon,'
    + 'Mendez,Silva,Shaw,Snyder,Mason,Dixon,Munoz,Hunt,Hicks,Holmes,'
    + 'Palmer,Wagner,Black,Robertson,Boyd,Rose,Stone,Salazar,Fox,Warren,'
    + 'Mills,Meyer,Rice,Schmidt,Garza,Daniels,Ferguson,Nichols,Stephens,Soto,'
    + 'Weaver,Ryan,Gardner,Payne,Grant,Dunn,Kelley,Spencer,Hawkins,Arnold,'
    + 'Pierce,Vazquez,Hansen,Peters,Santos,Hart,Bradley,Knight,Elliott,Cunningham,'
    + 'Duncan,Armstrong,Hudson,Carroll,Lane,Riley,Andrews,Alvarado,Delgado,Berry,'
    + 'Perkins,Hoffman,Johnston,Matthews,Richards,Contreras,Willis,Carpenter,Lawrence,Sandoval,'
    + 'Guerrero,Chapman,Rios,Estrada,Ortega,Watkins,Greene,Nunez,Wheeler,Bradshaw,'
    + 'Harper,Burke,Larson,Sutton,Lawson,Jensen,Harvey,Dean,Holt,Ashworth,'
    + 'Whitfield,Ainsley,Bancroft,Carrington,Dalton,Prescott,Thornton,Wexley,Yardley,Zeller,'
    + 'Abbott,Barlow,Baxter,Becker,Bishop,Boyle,Brennan,Briggs,Buchanan,Bullock,'
    + 'Caldwell,Callahan,Chambers,Chandler,Clarke,Cochran,Coffey,Constantin,Copeland,Corbett,'
    + 'Daley,Dawson,Doyle,Draper,Duffy,Eaton,Emerson,Farrell,Flynn,Fowler,'
    + 'Gallagher,Gallardo,Gibbons,Gill,Glover,Goodman,Gross,Hahn,Hampton,Hancock,'
    + 'Hardy,Harmon,Hayden,Heath,Herman,Hodges,Hogan,Hubbard,Humphrey,Irwin,'
    + 'Jarvis,Kane,Keating,Keller,Kenney,Kerr,Kirby,Lambert,Landry,Langley';

  var PAIR_RE = /([\u4e00-\u9fa5])([a-z]+[0-9])/g;
  var PINYIN = Object.create(null);

  function pairsOf(text) {
    var out = [];
    var m;
    PAIR_RE.lastIndex = 0;
    while ((m = PAIR_RE.exec(text)) !== null) out.push([m[1], m[2]]);
    return out;
  }

  function charsOf(text) {
    var ps = pairsOf(text);
    var seen = Object.create(null);
    var s = '';
    for (var i = 0; i < ps.length; i++) {
      var ch = ps[i][0];
      if (!PINYIN[ch]) PINYIN[ch] = ps[i][1];
      if (seen[ch]) continue;
      seen[ch] = 1;
      s += ch;
    }
    return s;
  }

  function listOf(text) {
    var toks = text.split(/\s+/);
    var out = [];
    for (var i = 0; i < toks.length; i++) {
      if (!toks[i]) continue;
      var s = charsOf(toks[i]);
      if (s) out.push(s);
    }
    return out;
  }

  function splitCsv(text) {
    var toks = text.split(',');
    var out = [];
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i].replace(/^\s+|\s+$/g, '');
      if (t) out.push(t);
    }
    return out;
  }

  var data = {
    surnameSingle: charsOf(SURN_SINGLE),
    surnameCompound: listOf(SURN_COMPOUND),
    givenMale: charsOf(GIVEN_MALE),
    givenFemale: charsOf(GIVEN_FEMALE),
    givenNeutral: charsOf(GIVEN_NEUTRAL),
    enMale: splitCsv(EN_MALE),
    enFemale: splitCsv(EN_FEMALE),
    enLast: splitCsv(EN_LAST),
    pinyin: PINYIN
  };

  root.SHT = root.SHT || {};
  root.SHT.namesData = data;
  if (typeof module === 'object' && module.exports) module.exports = data;
})(typeof globalThis !== 'undefined' ? globalThis : this);
