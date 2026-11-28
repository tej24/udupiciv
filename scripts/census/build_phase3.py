"""Phase 3 data: Village Directory amenities and land use, religion, mother tongue, 2025 rainfall.

usage: python build_phase3.py SRC_DIR
  SRC_DIR/build/vd.json                     (from parse_vd.py)
  SRC_DIR/DDW29C-01_MDDS.XLS                Census 2011 C-01 religion, Karnataka
  SRC_DIR/DDW-C16-STMT-MDDS-2900.XLSX       Census 2011 C-16 mother tongue, Karnataka
  SRC_DIR/karnataka_rainfall_2025.csv       KSNDMC 2025 rainfall: normal and actual by district/taluk/hobli
writes data/vd.json, data/culture.json, data/rain2025.json
"""
import json, sys, csv, os
import xlrd, openpyxl

SRC = sys.argv[1]
vd = json.load(open(os.path.join(SRC, 'build/vd.json')))

# ---- 1. Village Directory: keep the fields the map uses, with readable names ----
F = {  # column → key
    7: 'pp', 8: 'prim', 9: 'mid', 10: 'sec', 11: 'ssec', 12: 'college', 13: 'engg', 14: 'medc', 16: 'poly', 17: 'iti',
    22: 'chc', 23: 'phc', 24: 'phs', 27: 'hosp', 29: 'disp', 30: 'vet', 32: 'nursing', 33: 'mbbs', 37: 'pharmacy',
    39: 'tap', 40: 'well', 41: 'handpump', 42: 'borewell', 44: 'river', 45: 'tank',
    51: 'po', 52: 'spo', 54: 'pin', 55: 'landline', 57: 'mobile', 58: 'csc',
    60: 'bus', 61: 'rail', 66: 'ferry', 68: 'nh', 69: 'sh', 70: 'mdr', 72: 'pucca',
    76: 'bank', 77: 'atm', 78: 'agcredit', 79: 'shg', 80: 'pds', 82: 'market', 83: 'haat',
    86: 'anganwadi', 88: 'asha', 93: 'library', 96: 'polling',
    98: 'pw_dom', 99: 'pw_agri', 100: 'pw_com', 101: 'pw_all', 102: 'town', 103: 'town_dist',
    104: 'forest', 105: 'nonagri', 106: 'barren', 107: 'pasture', 108: 'treecrops', 109: 'culturable_waste',
    110: 'fallow_old', 111: 'fallow_cur', 112: 'sown', 113: 'irrigated', 114: 'unirrigated',
    115: 'irr_canal', 116: 'irr_wells', 117: 'irr_tanks', 118: 'irr_falls', 119: 'irr_other'}
def val(x):
    if x in ('Yes', 'No'): return x == 'Yes'
    if x in ('a', 'b', 'c'): return x
    try:
        f = float(x); return int(f) if f.is_integer() else f
    except ValueError: return x.title()
out = {c: {k: val(v[str(col)]) for col, k in F.items() if str(col) in v} | {'area_ha': val(v['4'])} for c, v in vd.items()}
json.dump({'note': 'Census of India 2011, District Census Handbook Udupi, Part XII-A (Village Directory). Counts = facilities in the village; a/b/c = nearest one is <5 km, 5-10 km or 10+ km away. Land use in hectares as in 2009.', 'villages': out},
          open('data/vd.json', 'w'), separators=(',', ':'))
print('vd.json', len(out), 'villages')

# ---- 2. Religion (C-01) by 2011 sub-district (rural/urban) and town ----
s = xlrd.open_workbook(os.path.join(SRC, 'DDW29C-01_MDDS.XLS')).sheet_by_index(0)
REL = ['hindu', 'muslim', 'christian', 'sikh', 'buddhist', 'jain', 'other', 'not_stated']
SUB = {'05522': 'Kundapura', '05523': 'Udupi', '05524': 'Karkal'}
religion = {'district': {}, 'block': {}, 'town': {}}
for i in range(s.nrows):
    r = s.row_values(i)
    if str(r[2]).strip() != '569': continue
    rec = {'total': int(r[7])} | {k: int(r[10 + 3 * j]) for j, k in enumerate(REL)}
    tru, town, sub = str(r[6]).strip(), str(r[4]).strip(), str(r[3]).strip()
    if town != '000000': religion['town'][town] = rec | {'name': str(r[5]).strip()}
    elif sub == '00000': religion['district'][tru] = rec
    else: religion['block'].setdefault(SUB[sub], {})[tru] = rec
assert religion['district']['Total']['total'] == 1177361

# ---- 3. Mother tongue (C-16) by 2011 sub-district ----
ws = openpyxl.load_workbook(os.path.join(SRC, 'DDW-C16-STMT-MDDS-2900.XLSX'), read_only=True).worksheets[0]
tongue = {}
for r in ws.iter_rows(values_only=True):
    if r[2] != '569' or not str(r[5]).endswith('000'): continue   # mother-tongue groups only
    area = 'District' if r[3] == '00000' else SUB[r[3]]
    name = ' '.join(str(r[6]).split()[1:]).title()
    tongue.setdefault(area, {})[name] = {'total': int(r[7]), 'rural': int(r[10]), 'urban': int(r[13])}
for a in tongue: tongue[a] = dict(sorted(tongue[a].items(), key=lambda kv: -kv[1]['total']))
assert sum(v['total'] for v in tongue['District'].values()) == 1177361
json.dump({'note': 'Census of India 2011: C-01 population by religious community; C-16 population by mother tongue (groups).', 'religion': religion, 'tongue': tongue},
          open('data/culture.json', 'w'), separators=(',', ':'))
print('culture.json: religion', len(religion['town']), 'towns; mother tongue', list(tongue))

# ---- 4. KSNDMC 2025 rainfall: Udupi district, taluks, hoblis ----
rows = list(csv.reader(open(os.path.join(SRC, 'karnataka_rainfall_2025.csv'))))
TAL = {'Karkala': 'Karkala', 'Kundapur': 'Kundapura', 'Udupi': 'Udupi', 'Bynduru': 'Bainduru', 'Bramhavara': 'Brahmavara', 'Kapu': 'Kapu', 'Hebri': 'Hebri'}
start = next(i for i, r in enumerate(rows) if r[1].strip().upper() == 'UDUPI')
rain = {'district': {'normal': float(rows[start][2]), 'actual': float(rows[start][3]), 'dep': int(rows[start][4])}, 'taluks': {}}
cur = None
for r in rows[start + 1:]:
    name = r[1].strip()
    if name.isupper(): break                        # next district
    rec = {'normal': float(r[2]), 'actual': float(r[3]), 'dep': int(r[4])}
    if int(r[0]) > 100:                              # taluk rows are numbered statewide (206–212), hoblis from 1
        cur = TAL[name]; rain['taluks'][cur] = rec | {'hoblis': {}}
    else:
        rain['taluks'][cur]['hoblis'][name] = rec
json.dump({'note': 'KSNDMC (Karnataka State Natural Disaster Monitoring Centre): annual rainfall 2025, normal and actual (mm), departure %.', **rain},
          open('data/rain2025.json', 'w'), indent=1)
print('rain2025.json', rain['district'], {k: (v['normal'], v['actual'], v['dep']) for k, v in rain['taluks'].items()})
