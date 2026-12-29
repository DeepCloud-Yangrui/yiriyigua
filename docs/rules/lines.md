# 《周易》动爻短引与白话

本地脚本 [lines.js](../../lines.js) 收录上经 30 卦、下经 34 卦，每卦从初爻到上爻各六条，共 384 条。乾的用九和坤的用六不占六爻中的位置。固定午时原先能出现的 24 条保留原编号、原短引、原白话与显示出处。其余 360 条补齐后，手工卦、其他时辰和报数均可用同一索引。不同起卦方式各自能产生的组合数仍有差别。

## 怎么核对一条

例如样例 A 的上卦为离、下卦为兑。查下表第 38 卦火泽睽，在分卦页的「易经」段从下往上数到第四爻，爻题为九四。程序用 `lookup('火泽睽',4)` 取得 `zhouyi-火泽睽-4`。短引中的「交孚」是互相信任的线索，白话据此解释相遇时的处境。此项只供阅读，不改变取数顺序。

- **版本与署名**　中文维基文库贡献者整理的[《周易》卦序与速查表](https://zh.wikisource.org/w/index.php?oldid=7907208&variant=zh-hans)及下表 64 个分卦页。2026-12-29 核对。各链接固定到所读修订，页面历史可查贡献者。版本指电子文本的修订号，纸本底本未另行比勘。
- **许可与改动**　古代经文属公版。分卦页注明的[署名－相同方式共享 4.0 国际许可](https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hans)适用于所用的维基文库整理文字。这里按简体显示摘取短句，省略上下文及异文注，沿用此许可分享所摘录的整理文字。白话由项目自撰，只提供一种读法。项目未采用第三方现代译注。
- **范围**　「已核对」指卦名、爻题、阴阳、爻位及所引文字与表中版本匹配。未校勘各传本，也不把爻辞中的吉凶用于现实预测。简体显示有时把卦名「乾」转作「干」，项目统一用乾。「遯」沿用页面简体名「遁」。有不同传写的字保留所取片段的页面写法。
- **检查**　先依速查表的上下卦组合查出全名，再取分卦页前六条爻辞，舍去后面的彖、象及文言。逐条比对短引在本爻内是否连续出现。离线执行 `node --test tests/lines.test.cjs`，按八种上卦、八种下卦、六个爻位遍历，与起卦模块独立算出的阴阳和爻题交叉核对。测试另查上下经首尾、样例 A、错误卦名与越界输入。运行网页与测试都不需要访问下列链接。

## 修订与爻题对照

每行爻题按初、二、三、四、五、上的顺序排列。点击卦名可核对同一版本的经文。

| 卦序 | 分卦页 | 修订号 | 六爻 |
|---:|---|---:|---|
| 1 | [乾为天](https://zh.wikisource.org/w/index.php?oldid=2404991&variant=zh-hans) | 2404991 | 初九、九二、九三、九四、九五、上九 |
| 2 | [坤为地](https://zh.wikisource.org/w/index.php?oldid=2404999&variant=zh-hans) | 2404999 | 初六、六二、六三、六四、六五、上六 |
| 3 | [水雷屯](https://zh.wikisource.org/w/index.php?oldid=10643482&variant=zh-hans) | 10643482 | 初九、六二、六三、六四、九五、上六 |
| 4 | [山水蒙](https://zh.wikisource.org/w/index.php?oldid=10645379&variant=zh-hans) | 10645379 | 初六、九二、六三、六四、六五、上九 |
| 5 | [水天需](https://zh.wikisource.org/w/index.php?oldid=10643261&variant=zh-hans) | 10643261 | 初九、九二、九三、六四、九五、上六 |
| 6 | [天水讼](https://zh.wikisource.org/w/index.php?oldid=10645409&variant=zh-hans) | 10645409 | 初六、九二、六三、九四、九五、上九 |
| 7 | [地水师](https://zh.wikisource.org/w/index.php?oldid=2405011&variant=zh-hans) | 2405011 | 初六、九二、六三、六四、六五、上六 |
| 8 | [水地比](https://zh.wikisource.org/w/index.php?oldid=10645543&variant=zh-hans) | 10645543 | 初六、六二、六三、六四、九五、上六 |
| 9 | [风天小畜](https://zh.wikisource.org/w/index.php?oldid=10645530&variant=zh-hans) | 10645530 | 初九、九二、九三、六四、九五、上九 |
| 10 | [天泽履](https://zh.wikisource.org/w/index.php?oldid=10647513&variant=zh-hans) | 10647513 | 初九、九二、六三、九四、九五、上九 |
| 11 | [地天泰](https://zh.wikisource.org/w/index.php?oldid=2106138&variant=zh-hans) | 2106138 | 初九、九二、九三、六四、六五、上六 |
| 12 | [天地否](https://zh.wikisource.org/w/index.php?oldid=10645603&variant=zh-hans) | 10645603 | 初六、六二、六三、九四、九五、上九 |
| 13 | [天火同人](https://zh.wikisource.org/w/index.php?oldid=10645635&variant=zh-hans) | 10645635 | 初九、六二、九三、九四、九五、上九 |
| 14 | [火天大有](https://zh.wikisource.org/w/index.php?oldid=10645712&variant=zh-hans) | 10645712 | 初九、九二、九三、九四、六五、上九 |
| 15 | [地山谦](https://zh.wikisource.org/w/index.php?oldid=2106142&variant=zh-hans) | 2106142 | 初六、六二、九三、六四、六五、上六 |
| 16 | [雷地豫](https://zh.wikisource.org/w/index.php?oldid=10645735&variant=zh-hans) | 10645735 | 初六、六二、六三、九四、六五、上六 |
| 17 | [泽雷随](https://zh.wikisource.org/w/index.php?oldid=13682578&variant=zh-hans) | 13682578 | 初九、六二、六三、九四、九五、上六 |
| 18 | [山风蛊](https://zh.wikisource.org/w/index.php?oldid=2106145&variant=zh-hans) | 2106145 | 初六、九二、九三、六四、六五、上九 |
| 19 | [地泽临](https://zh.wikisource.org/w/index.php?oldid=2106146&variant=zh-hans) | 2106146 | 初九、九二、六三、六四、六五、上六 |
| 20 | [风地观](https://zh.wikisource.org/w/index.php?oldid=10645159&variant=zh-hans) | 10645159 | 初六、六二、六三、六四、九五、上九 |
| 21 | [火雷噬嗑](https://zh.wikisource.org/w/index.php?oldid=10645753&variant=zh-hans) | 10645753 | 初九、六二、六三、九四、六五、上九 |
| 22 | [山火贲](https://zh.wikisource.org/w/index.php?oldid=2405035&variant=zh-hans) | 2405035 | 初九、六二、九三、六四、六五、上九 |
| 23 | [山地剥](https://zh.wikisource.org/w/index.php?oldid=10645800&variant=zh-hans) | 10645800 | 初六、六二、六三、六四、六五、上九 |
| 24 | [地雷复](https://zh.wikisource.org/w/index.php?oldid=10643037&variant=zh-hans) | 10643037 | 初九、六二、六三、六四、六五、上六 |
| 25 | [天雷无妄](https://zh.wikisource.org/w/index.php?oldid=10645038&variant=zh-hans) | 10645038 | 初九、六二、六三、九四、九五、上九 |
| 26 | [山天大畜](https://zh.wikisource.org/w/index.php?oldid=10646304&variant=zh-hans) | 10646304 | 初九、九二、九三、六四、六五、上九 |
| 27 | [山雷颐](https://zh.wikisource.org/w/index.php?oldid=10643091&variant=zh-hans) | 10643091 | 初九、六二、六三、六四、六五、上九 |
| 28 | [泽风大过](https://zh.wikisource.org/w/index.php?oldid=10645184&variant=zh-hans) | 10645184 | 初六、九二、九三、九四、九五、上六 |
| 29 | [坎为水](https://zh.wikisource.org/w/index.php?oldid=10646381&variant=zh-hans) | 10646381 | 初六、九二、六三、六四、九五、上六 |
| 30 | [离为火](https://zh.wikisource.org/w/index.php?oldid=14150014&variant=zh-hans) | 14150014 | 初九、六二、九三、九四、六五、上九 |
| 31 | [泽山咸](https://zh.wikisource.org/w/index.php?oldid=10646450&variant=zh-hans) | 10646450 | 初六、六二、九三、九四、九五、上六 |
| 32 | [雷风恒](https://zh.wikisource.org/w/index.php?oldid=10646486&variant=zh-hans) | 10646486 | 初六、九二、九三、九四、六五、上六 |
| 33 | [天山遁](https://zh.wikisource.org/w/index.php?oldid=10645108&variant=zh-hans) | 10645108 | 初六、六二、九三、九四、九五、上九 |
| 34 | [雷天大壮](https://zh.wikisource.org/w/index.php?oldid=10646529&variant=zh-hans) | 10646529 | 初九、九二、九三、九四、六五、上六 |
| 35 | [火地晋](https://zh.wikisource.org/w/index.php?oldid=10646579&variant=zh-hans) | 10646579 | 初六、六二、六三、九四、六五、上九 |
| 36 | [地火明夷](https://zh.wikisource.org/w/index.php?oldid=10644507&variant=zh-hans) | 10644507 | 初九、六二、九三、六四、六五、上六 |
| 37 | [风火家人](https://zh.wikisource.org/w/index.php?oldid=2405005&variant=zh-hans) | 2405005 | 初九、六二、九三、六四、九五、上九 |
| 38 | [火泽睽](https://zh.wikisource.org/w/index.php?oldid=10646622&variant=zh-hans) | 10646622 | 初九、九二、六三、九四、六五、上九 |
| 39 | [水山蹇](https://zh.wikisource.org/w/index.php?oldid=2405036&variant=zh-hans) | 2405036 | 初六、六二、九三、六四、九五、上六 |
| 40 | [雷水解](https://zh.wikisource.org/w/index.php?oldid=10646666&variant=zh-hans) | 10646666 | 初六、九二、六三、九四、六五、上六 |
| 41 | [山泽损](https://zh.wikisource.org/w/index.php?oldid=10646704&variant=zh-hans) | 10646704 | 初九、九二、六三、六四、六五、上九 |
| 42 | [风雷益](https://zh.wikisource.org/w/index.php?oldid=10646726&variant=zh-hans) | 10646726 | 初九、六二、六三、六四、九五、上九 |
| 43 | [泽天夬](https://zh.wikisource.org/w/index.php?oldid=2405003&variant=zh-hans) | 2405003 | 初九、九二、九三、九四、九五、上六 |
| 44 | [天风姤](https://zh.wikisource.org/w/index.php?oldid=10646826&variant=zh-hans) | 10646826 | 初六、九二、九三、九四、九五、上九 |
| 45 | [泽地萃](https://zh.wikisource.org/w/index.php?oldid=10647546&variant=zh-hans) | 10647546 | 初六、六二、六三、九四、九五、上六 |
| 46 | [地风升](https://zh.wikisource.org/w/index.php?oldid=10646879&variant=zh-hans) | 10646879 | 初六、九二、九三、六四、六五、上六 |
| 47 | [泽水困](https://zh.wikisource.org/w/index.php?oldid=10647032&variant=zh-hans) | 10647032 | 初六、九二、六三、九四、九五、上六 |
| 48 | [水风井](https://zh.wikisource.org/w/index.php?oldid=10645240&variant=zh-hans) | 10645240 | 初六、九二、九三、六四、九五、上六 |
| 49 | [泽火革](https://zh.wikisource.org/w/index.php?oldid=10643173&variant=zh-hans) | 10643173 | 初九、六二、九三、九四、九五、上六 |
| 50 | [火风鼎](https://zh.wikisource.org/w/index.php?oldid=10647086&variant=zh-hans) | 10647086 | 初六、九二、九三、九四、六五、上九 |
| 51 | [震为雷](https://zh.wikisource.org/w/index.php?oldid=10644930&variant=zh-hans) | 10644930 | 初九、六二、六三、九四、六五、上六 |
| 52 | [艮为山](https://zh.wikisource.org/w/index.php?oldid=10647135&variant=zh-hans) | 10647135 | 初六、六二、九三、六四、六五、上九 |
| 53 | [风山渐](https://zh.wikisource.org/w/index.php?oldid=2560535&variant=zh-hans) | 2560535 | 初六、六二、九三、六四、九五、上九 |
| 54 | [雷泽归妹](https://zh.wikisource.org/w/index.php?oldid=10647182&variant=zh-hans) | 10647182 | 初九、九二、六三、九四、六五、上六 |
| 55 | [雷火丰](https://zh.wikisource.org/w/index.php?oldid=10645290&variant=zh-hans) | 10645290 | 初九、六二、九三、九四、六五、上六 |
| 56 | [火山旅](https://zh.wikisource.org/w/index.php?oldid=10647234&variant=zh-hans) | 10647234 | 初六、六二、九三、九四、六五、上九 |
| 57 | [巽为风](https://zh.wikisource.org/w/index.php?oldid=10644966&variant=zh-hans) | 10644966 | 初六、九二、九三、六四、九五、上九 |
| 58 | [兑为泽](https://zh.wikisource.org/w/index.php?oldid=2404993&variant=zh-hans) | 2404993 | 初九、九二、六三、九四、九五、上六 |
| 59 | [风水涣](https://zh.wikisource.org/w/index.php?oldid=10647580&variant=zh-hans) | 10647580 | 初六、九二、六三、六四、九五、上九 |
| 60 | [水泽节](https://zh.wikisource.org/w/index.php?oldid=2405027&variant=zh-hans) | 2405027 | 初九、九二、六三、六四、九五、上六 |
| 61 | [风泽中孚](https://zh.wikisource.org/w/index.php?oldid=10647425&variant=zh-hans) | 10647425 | 初九、九二、六三、六四、九五、上九 |
| 62 | [雷山小过](https://zh.wikisource.org/w/index.php?oldid=10643238&variant=zh-hans) | 10643238 | 初六、六二、九三、九四、六五、上六 |
| 63 | [水火既济](https://zh.wikisource.org/w/index.php?oldid=2572417&variant=zh-hans) | 2572417 | 初九、六二、九三、六四、九五、上六 |
| 64 | [火水未济](https://zh.wikisource.org/w/index.php?oldid=10647450&variant=zh-hans) | 10647450 | 初六、九二、六三、九四、六五、上九 |
