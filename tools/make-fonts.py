# 重做字体子集：python3 tools/make-fonts.py 放原字体的目录
# 原字体：思源宋体 SourceHanSerifCN-Heavy.otf、SourceHanSerifCN-Medium.otf，Bodoni Moda 的可变字体 BodoniModa.ttf
import glob, os, sys
from fontTools import subset
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__)); SKILL = os.path.join(HERE, '..', 'skills', 'ai-payslip'); SRC = sys.argv[1]; OUT = os.path.join(SKILL, 'assets', 'fonts')

def gb2312(lo, hi):
    out = []
    for a in range(lo, hi):
        for b in range(0xA1, 0xFF):
            try: out.append(bytes([a, b]).decode('gb2312'))
            except UnicodeDecodeError: pass
    return ''.join(out)

ASCII = ''.join(map(chr, range(32, 127)))
MORE = '怼呗咩嗨嘞囧啵嘚瑟嗑咻嘣甭忒咋薅撸躺卷爽绝癫铠擂祂堃喆·—…＊￥€' + ''.join(open(f, encoding='utf8').read() for f in glob.glob(os.path.join(SKILL, 'scripts', '**', '*.mjs'), recursive=True))

def make(src, text, name, out):
    font = TTFont(os.path.join(SRC, src)); o = subset.Options()
    o.layout_features = ['kern', 'palt', 'halt', 'lnum']; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]; o.notdef_outline = True; o.flavor = 'woff2'
    s = subset.Subsetter(o); s.populate(text=text); s.subset(font)
    for r in font['name'].names:  # 许可要求：改过的字体不能再叫原来的名字
        if r.nameID in (1, 3, 4, 16): r.string = name
        if r.nameID == 6: r.string = name.replace(' ', '')
    if 'CFF ' in font:
        cff = font['CFF '].cff; cff.fontNames = [name.replace(' ', '')]; top = cff.topDictIndex[0]
        for k in ('FullName', 'FamilyName'):
            if hasattr(top, k): setattr(top, k, name)
    font.flavor = 'woff2'; path = os.path.join(OUT, out); font.save(path); print(out, round(os.path.getsize(path) / 1e6, 2), 'MB')

make('SourceHanSerifCN-Heavy.otf', gb2312(0xA1, 0xF8) + ASCII + MORE, 'Payslip Song', 'PayslipSong.woff2')
make('SourceHanSerifCN-Medium.otf', gb2312(0xA1, 0xAA) + gb2312(0xB0, 0xD8) + ASCII + MORE, 'Payslip Song Text', 'PayslipSongText.woff2')
make('BodoniModa.ttf', '0123456789$,.%:+- ', 'Payslip Num', 'PayslipNum.woff2')
