"""Parse the Census 2011 Village Directory (DCHB Part XII-A, Udupi) → build/vd.json.

usage: python parse_vd.py source/UDUPI_VD.pdf data/units.json build/vd.json
Every village row is keyed by its 6-digit location code. Pages come in a repeating
cycle of column groups (1–15, 16–31, 32–42, 43–57, 58–67, 68–83, 84–97, 98–109, 110–119, 120–122);
some pages print the code first, others last.
"""
import json, re, sys
import pypdf

PDF, UNITS, OUT = sys.argv[1:4]
codes = {u['c'] for u in json.load(open(UNITS)) if u['c'].startswith('60')}
r = pypdf.PdfReader(PDF)

def fix_codes(line):
    # rejoin codes the PDF split with a stray space, e.g. "60867 6", "6087 11" or "6 08695"
    t = line.split(); out = []; i = 0
    while i < len(t):
        if i + 1 < len(t) and t[i].isdigit() and t[i + 1].isdigit() and t[i] not in codes and t[i + 1] not in codes and t[i] + t[i + 1] in codes:
            out.append(t[i] + t[i + 1]); i += 2
        else:
            out.append(t[i]); i += 1
    return ' '.join(out)

def mend(line):
    # repair words and decimals the PDF split with a stray space: "Ye s", "Y es", "N o", "29 .9", "32. 8"
    line = re.sub(r'\bY ?e ?s\b', 'Yes', line); line = re.sub(r'\bN o\b', 'No', line)
    line = re.sub(r'(\d) \.(\d)', r'\1.\2', line); line = re.sub(r'(\d\.) (\d)', r'\1\2', line)
    return line

rows, fails, pages = {}, [], 0
for p in range(100, len(r.pages)):
    t = r.pages[p].extract_text() or ''
    if 'TOWN DIRECTORY STATEMENTS' in t or 'APPENDIX' in t: break
    L = [mend(fix_codes(l.strip())) for l in t.split('\n')]
    hdr = next((l for l in L if re.fullmatch(r'(\d+ ){3,}\d+', l)), None)
    if not hdr: continue
    cols = [int(x) for x in hdr.split()]
    if cols[:3] != [1, 2, 3] and cols[-1] != 3: continue
    if cols[-2:] == [2, 3]: continue          # commodities page (free text)
    lead = cols[:3] == [1, 2, 3]
    data_cols = cols[3:] if lead else cols[:-1]
    pages += 1
    for l in L:
        toks = l.split()
        ci = [i for i, tk in enumerate(toks) if tk in codes]
        if not ci: continue
        i = ci[0]; code = toks[i]
        vals = toks[i + 1:] if lead else toks[:i]
        if data_cols[0] == 98:                # electricity ×4, nearest-town name, distance code, 6 land-use numbers
            if len(vals) < 12: fails.append((p, code, l)); continue
            v = vals[:4] + [' '.join(vals[4:-7]), vals[-7]] + vals[-6:]
        else:
            v = vals
        if len(v) == len(data_cols) + 1 and data_cols[0] == 110:
            # one number split in two: pick the join for which irrigated (113) = sum of sources (115–119)
            for k in range(len(v) - 1):
                w = v[:k] + [v[k] + v[k + 1]] + v[k + 2:]
                try:
                    f = [float(x) for x in w]
                    if abs(f[3] - sum(f[5:10])) < 0.15: v = w; break
                except ValueError: pass
        if len(v) != len(data_cols):
            fails.append((p, code, l)); continue
        rec = rows.setdefault(code, {})
        for c, x in zip(data_cols, v): rec[c] = x
        if lead and data_cols[0] == 4:        # first page carries the village name
            rec['name'] = ' '.join(toks[1:i])

print(f'pages parsed {pages}, villages {len(rows)} of {len(codes)}, row failures {len(fails)}')
for f in fails[:15]: print('  FAIL p', f[0], f[1], f[2][:140])
missing = sorted(codes - set(rows)); print('missing villages', missing[:20])
complete = [c for c in rows if all(k in rows[c] for k in range(4, 120))]
print('villages with every column 4–119:', len(complete))
json.dump(rows, open(OUT, 'w'))
