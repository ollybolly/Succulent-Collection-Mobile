# Build data/geo.json for the Collection map from Natural Earth (public domain).
# Usage: python3 tools/make_geo.py data/geo.json <folder with Natural Earth GeoJSON>/   (needs shapely)
# Files: ne_50m_admin_0_countries, ne_10m_admin_1_states_provinces, ne_10m_geography_regions_polys
# and ne_10m_populated_places_simple (saved as pp.geojson), from github.com/nvkelso/natural-earth-vector/geojson
# land: country outlines as SVG paths in units of 1/20 degree (x = lon*20, y = -lat*20)
# lines: state/province boundaries for main succulent countries
# places: [name, aliases, iso_a2, lat, lon, west, south, east, north, kind]
#   kind: c country, r state/province, m merged region, g geographic feature,
#         k curated region, t town (towns only match when the country is named too)
import json, sys, unicodedata, re
from shapely.geometry import shape, Point, MultiPolygon, Polygon
from shapely.ops import unary_union

SRC = sys.argv[2] if len(sys.argv) > 2 else 'naturalearth/'
OUT = sys.argv[1]
S = 20  # units per degree

def rnd(v): return round(v, 2)

def norm(s):
    s = unicodedata.normalize('NFD', s or '')
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

def title(s):
    if s.isupper(): s = s.title().replace("’S", "’s")
    return s

def ring_path(coords):
    pts = [(round(x * S), round(-y * S)) for x, y in coords]
    out, last = [], None
    for p in pts:
        if p != last: out.append(p); last = p
    if len(out) < 3: return ''
    d = f'M{out[0][0]} {out[0][1]}'
    prev = out[0]
    rel = []
    for p in out[1:]:
        rel.append(f'{p[0]-prev[0]} {p[1]-prev[1]}'); prev = p
    return d + 'l' + ' '.join(rel).replace(' -', '-') + 'z'

def geom_path(g, tol, min_area):
    g = g.simplify(tol, preserve_topology=True)
    polys = [g] if isinstance(g, Polygon) else list(getattr(g, 'geoms', []))
    out = ''
    for p in polys:
        if not isinstance(p, Polygon) or p.area < min_area: continue
        out += ring_path(p.exterior.coords)
    return out

def line_path(g, tol):
    g = g.simplify(tol)
    parts = [g] if g.geom_type == 'LineString' else list(getattr(g, 'geoms', []))
    out = ''
    for ln in parts:
        if ln.geom_type != 'LineString': continue
        pts = [(round(x * S), round(-y * S)) for x, y in ln.coords]
        if len(pts) < 2: continue
        d = f'M{pts[0][0]} {pts[0][1]}l'
        prev = pts[0]; rel = []
        for p in pts[1:]:
            if p == prev: continue
            rel.append(f'{p[0]-prev[0]} {p[1]-prev[1]}'); prev = p
        if rel: out += d + ' '.join(rel).replace(' -', '-')
    return out

def bbox(g):
    w, s, e, n = g.bounds
    return [round(w, 1), round(s, 1), round(e, 1), round(n, 1)]

places = []
def add(name, aliases, a2, lat, lon, bb, kind):
    al = [a for a in dict.fromkeys(aliases) if a and norm(a) and norm(a) != norm(name)]
    places.append([name, '|'.join(al), a2 or '', rnd(lat), rnd(lon), *bb, kind])

# ---- countries
cf = json.load(open(SRC + 'ne_50m_admin_0_countries.geojson'))['features']
land, cgeoms, cname = [], {}, {}
EXTRA = {'US': ['USA', 'U S A', 'United States', 'America', 'US'], 'GB': ['UK', 'Britain', 'Great Britain', 'England', 'Scotland', 'Wales'],
         'ZA': ['RSA', 'Suid-Afrika', 'S Africa'], 'MX': ['Méjico'], 'BR': ['Brasil'], 'CD': ['DR Congo', 'DRC'], 'CV': ['Cape Verde Islands'],
         'MG': ['Madagasikara'], 'TZ': ['Tanganyika'], 'NA': ['South West Africa', 'SWA'], 'SZ': ['Swaziland'], 'MK': ['Macedonia'], 'CZ': ['Czech Republic']}
for f in cf:
    p = f['properties']
    a2 = p['ISO_A2_EH'] if p['ISO_A2_EH'] != '-99' else p['ADM0_A3'][:2]
    if p['ADMIN'] == 'Antarctica': continue
    g = shape(f['geometry'])
    path = geom_path(g, 0.03, 0.004)
    if not path: continue
    name = p['NAME']
    land.append([a2, path])
    cgeoms[a2] = g if a2 not in cgeoms else cgeoms[a2].union(g)
    cname[a2] = name
    al = [p['NAME_LONG'], p['ADMIN'], p['NAME_EN'], p['NAME_ES'], p['NAME_PT'], p['NAME_FR'], p['NAME_DE'], p['FORMAL_EN'], p['NAME_ALT'], p['NAME_SORT']] + EXTRA.get(a2, [])
    polys = [g] if isinstance(g, Polygon) else list(g.geoms)
    big = max(q.area for q in polys)
    core = unary_union([q for q in polys if q.area >= big * 0.05 and abs(q.centroid.x - p['LABEL_X']) < 35]) or g
    if core.is_empty: core = g
    add({'United States of America': 'USA'}.get(name, name), al + [name], a2, p['LABEL_Y'], p['LABEL_X'], bbox(core), 'c')
country_norms = {norm(x) for pl in places for x in [pl[0], *pl[1].split('|')] if x}

GENERIC = set('north south east west northern southern eastern western central centre center capital coast coastal island islands lakes lake upper lower sur norte este oeste centro centre interior highlands lowlands region province district mountains plains valley river delta north east north west south east south west far north'.split()) | {
    'north east', 'north west', 'south east', 'south west', 'far north', 'far west', 'grand', 'la', 'el', 'santa', 'san'}

def okname(n):
    k = norm(n)
    return k and k not in GENERIC and len(k) >= 3

def owner(lat, lon):
    pt = Point(lon, lat)
    for a2, g in cgeoms.items():
        if g.contains(pt): return a2
    return ''

# ---- states and provinces, plus merged regions sharing an alternate name or a 'region' field
af = json.load(open(SRC + 'ne_10m_admin_1_states_provinces.geojson'))['features']
groups = {}
LINES = {'MX', 'US', 'ZA', 'NA', 'MG', 'BR', 'AR', 'BO', 'PE', 'CL', 'AU', 'ES'}
lines = []
for f in af:
    p = f['properties']; a2 = p['iso_a2']
    if not p['name'] or a2 in ('-1', '-99', None): continue
    g = shape(f['geometry'])
    name = p['name']
    al = [p.get('name_en'), p.get('woe_name')]
    alts = [a.strip() for a in (p.get('name_alt') or '').split('|') if a.strip()]
    # alternates shared by several provinces become a merged region instead
    shared = [a for a in alts if sum(1 for q in af if q['properties']['iso_a2'] == a2 and a in (q['properties'].get('name_alt') or '').split('|')) > 1]
    for a in alts:
        if a in shared: groups.setdefault((a2, a), []).append(g)
        else: al.append(a)
    if p.get('region') and norm(p['region']) != norm(name):
        groups.setdefault((a2, p['region']), []).append(g)
    if norm(name) in country_norms and norm(name) == norm(cname.get(a2, '')):
        if a2 == 'MX': name, al = 'Estado de México', ['State of Mexico', 'Mexico State', 'Edomex']
        else: continue
    if not okname(name): continue
    add(name, [a for a in al if a and okname(a)], a2, p['latitude'], p['longitude'], bbox(g), 'r')
for (a2, nm), gs in groups.items():
    if not okname(nm) or len(gs) < 2: continue
    u = unary_union(gs); c = u.representative_point() if not u.centroid.within(u) else u.centroid
    nm2 = {'Canary Is.': 'Canary Islands'}.get(nm, nm)
    add(nm2, [nm], a2, c.y, c.x, bbox(u), 'm')

# boundary lines between provinces of the main succulent countries
for a2 in sorted(LINES):
    gs = [shape(f['geometry']) for f in af if f['properties']['iso_a2'] == a2]
    if not gs: continue
    inner = unary_union([g.boundary for g in gs]).difference(cgeoms[a2].boundary.buffer(0.05))
    lines.append([a2, line_path(inner, 0.05)])

# ---- geographic features (deserts, plateaus, islands, ranges...)
KEEP = {'Desert', 'Plateau', 'Basin', 'Plain', 'Island group', 'Island', 'Range/mtn', 'Geoarea', 'Pen/cape', 'Peninsula', 'Valley', 'Coast', 'Lowland'}
admin_norms = {norm(pl[0]) for pl in places if pl[-1] in 'rm'}
gf = json.load(open(SRC + 'ne_10m_geography_regions_polys.geojson'))['features']
for f in gf:
    p = f['properties']
    if p['FEATURECLA'] not in KEEP: continue
    name = title(p['NAME']).replace('Pen.', 'Peninsula').replace('Plat.', 'Plateau').replace(' Mts.', ' Mountains').replace(' Ra.', ' Range').replace(' Is.', ' Islands').replace('Arch.', 'Archipelago')
    if not okname(name) or norm(name) in country_norms or norm(name) in admin_norms: continue
    g = shape(f['geometry'])
    c = g.centroid if g.centroid.within(g) else g.representative_point()
    al = [p.get('NAMEALT'), p.get('NAME_EN')]
    base = re.sub(r'\b(desert|desierto de|plateau|mountains|range|peninsula|islands)\b', '', norm(name)).strip()
    if p['FEATURECLA'] in ('Desert',) and base and base not in country_norms and base not in admin_norms: al.append(base)
    add(name, [a for a in al if a and okname(a)], owner(c.y, c.x), c.y, c.x, bbox(g), 'g')

# ---- curated succulent regions and localities: name|aliases, a2, lat, lon, half-size degrees, needs country
CUR = [
 ('Namaqualand|Namaqua|Little Namaqualand|Klein Namakwaland|Namakwaland', 'ZA', -30.0, 17.9, 1.2, 0),
 ('Great Namaqualand|Groot Namakwaland', 'NA', -26.5, 17.5, 2.0, 0),
 ('Richtersveld', 'ZA', -28.4, 17.1, 0.4, 0),
 ('Knersvlakte', 'ZA', -31.25, 18.55, 0.3, 0),
 ('Little Karoo|Klein Karoo|Little Karroo|Klein Karroo', 'ZA', -33.55, 21.6, 1.0, 0),
 ('Great Karoo|Groot Karoo|Great Karroo|Karoo|Karroo', 'ZA', -32.3, 22.8, 2.0, 0),
 ('Tanqua Karoo|Tankwa Karoo|Tanqua|Tankwa', 'ZA', -32.3, 19.95, 0.4, 0),
 ('Robertson Karoo', 'ZA', -33.8, 19.9, 0.3, 0),
 ('Bushmanland|Boesmanland', 'ZA', -29.7, 19.8, 1.0, 0),
 ('Hantam', 'ZA', -31.4, 19.8, 0.4, 0),
 ('Cape Province|Cape Colony|Kaapprovinsie', 'ZA', -31.5, 21.5, 3.5, 0),
 ('Transvaal', 'ZA', -25.0, 29.5, 2.5, 0),
 ('Natal|Zululand', 'ZA', -28.7, 30.9, 1.5, 0),
 ('Gariep|Orange River', 'ZA', -28.6, 19.0, 2.0, 0),
 ('Sperrgebiet|Diamond Area', 'NA', -27.3, 15.8, 1.0, 0),
 ('Kaokoveld|Kaokoland', 'NA', -18.5, 13.4, 1.3, 0),
 ('Damaraland', 'NA', -20.5, 14.5, 1.2, 0),
 ('Brandberg', 'NA', -21.13, 14.58, 0.2, 0),
 ('Spitzkoppe', 'NA', -21.83, 15.2, 0.1, 0),
 ('Tehuacán-Cuicatlán|Tehuacan Cuicatlan|Tehuacán Valley|Valle de Tehuacán', 'MX', 18.1, -97.2, 0.6, 0),
 ('Tehuacán|Tehuacan', 'MX', 18.46, -97.39, 0.1, 0),
 ('Sierra Gorda', 'MX', 21.3, -99.6, 0.4, 0),
 ('Metztitlán|Metztitlan', 'MX', 20.6, -98.76, 0.2, 0),
 ('Real de Catorce|Real de 14', 'MX', 23.69, -100.88, 0.1, 0),
 ('Cuatro Ciénegas|Cuatro Cienegas', 'MX', 26.99, -102.07, 0.2, 0),
 ('Mapimí|Mapimi|Bolsón de Mapimí', 'MX', 25.83, -103.85, 0.5, 0),
 ('Jaumave', 'MX', 23.41, -99.38, 0.1, 0),
 ('Miquihuana', 'MX', 23.57, -99.75, 0.1, 0),
 ('Rioverde|Río Verde', 'MX', 21.93, -100.0, 0.2, 1),
 ('Guadalcázar|Guadalcazar', 'MX', 22.62, -100.4, 0.1, 0),
 ('Cerro Potosí|Cerro Potosi', 'MX', 24.87, -100.23, 0.1, 0),
 ('Sierra Madre Oriental', 'MX', 23.0, -99.6, 3.0, 0),
 ('Sierra Madre Occidental', 'MX', 25.0, -106.0, 4.0, 0),
 ('Sierra Madre del Sur', 'MX', 17.3, -99.5, 2.0, 0),
 ('Mojave Desert|Mojave|Mohave Desert', 'US', 35.0, -116.0, 2.0, 0),
 ('Grand Canyon', 'US', 36.1, -112.1, 0.4, 0),
 ('Chapada Diamantina', 'BR', -12.5, -41.4, 0.8, 0),
 ('Serra do Espinhaço|Espinhaço|Espinhaco', 'BR', -18.5, -43.6, 2.0, 0),
 ('Caatinga', 'BR', -8.5, -40.5, 4.0, 0),
 ('Puna|Puna de Atacama', 'AR', -24.0, -67.0, 2.0, 0),
 ('Quebrada de Humahuaca|Humahuaca', 'AR', -23.2, -65.35, 0.3, 0),
 ('Spiny forest|Spiny forests|Spiny thicket', 'MG', -24.5, 44.5, 1.5, 0),
 ('Tolagnaro|Fort Dauphin|Taolagnaro|Taolanaro', 'MG', -25.03, 46.98, 0.1, 0),
 ('Isalo', 'MG', -22.55, 45.35, 0.3, 0),
 ('Itremo', 'MG', -20.6, 46.6, 0.3, 0),
 ('Canary Islands|Canaries|Canarias|Islas Canarias', 'ES', 28.3, -15.8, 2.0, 0),
 ('Southern Africa', '', -26.0, 24.0, 10.0, 0), ('East Africa|Eastern Africa', '', -2.0, 36.0, 9.0, 0),
 ('Horn of Africa', '', 8.0, 46.0, 6.0, 0), ('West Africa|Western Africa', '', 12.0, -4.0, 10.0, 0), ('North Africa|Northern Africa', '', 28.0, 10.0, 14.0, 0),
 ('Africa', '', 2.0, 20.0, 30.0, 0), ('South America', '', -18.0, -60.0, 22.0, 0), ('Central America', '', 13.0, -86.0, 6.0, 0),
 ('North America', '', 40.0, -100.0, 25.0, 0), ('Caribbean|West Indies', '', 18.5, -72.0, 8.0, 0), ('Arabia', '', 22.0, 46.0, 10.0, 0),
 ('Vanrhynsdorp', 'ZA', -31.6, 18.75, 0.1, 1), ('Calvinia', 'ZA', -31.47, 19.78, 0.1, 1),
 ('Pofadder', 'ZA', -29.13, 19.39, 0.1, 1), ('Aggeneys', 'ZA', -29.25, 18.85, 0.1, 1),
 ('Kenhardt', 'ZA', -29.35, 21.15, 0.1, 1), ('Garies', 'ZA', -30.56, 18.0, 0.1, 1),
 ('Kamieskroon', 'ZA', -30.2, 17.93, 0.1, 1), ('Nieuwoudtville', 'ZA', -31.37, 19.1, 0.1, 1),
 ('Clanwilliam', 'ZA', -32.18, 18.89, 0.1, 1), ('Port Nolloth', 'ZA', -29.25, 16.87, 0.1, 1),
 ('Ladismith', 'ZA', -33.5, 21.27, 0.1, 1), ('Laingsburg', 'ZA', -33.2, 20.86, 0.1, 1),
 ('Montagu', 'ZA', -33.79, 20.12, 0.1, 1), ('Prince Albert', 'ZA', -33.22, 22.03, 0.1, 1),
 ('Graaff-Reinet', 'ZA', -32.25, 24.53, 0.1, 1), ('Steytlerville', 'ZA', -33.33, 24.34, 0.1, 1),
 ('Willowmore', 'ZA', -33.29, 23.49, 0.1, 1), ('Jansenville', 'ZA', -32.94, 24.67, 0.1, 1),
 ('Uniondale', 'ZA', -33.66, 23.12, 0.1, 1), ('Kleinzee', 'ZA', -29.68, 17.08, 0.1, 1),
 ('Eksteenfontein', 'ZA', -28.82, 17.25, 0.1, 1), ('Rosh Pinah', 'NA', -27.96, 16.77, 0.1, 1),
 ('Aus', 'NA', -26.66, 16.26, 0.1, 1), ('Rioverde', 'MX', 21.93, -100.0, 0.1, 1),
]
for nm, a2, lat, lon, r, need in CUR:
    names = nm.split('|')
    places.append([names[0], '|'.join(names[1:]), a2, lat, lon, *([] if need else [rnd(lon - r), rnd(lat - r), rnd(lon + r), rnd(lat + r)]), 't' if need else 'k'])

# ---- towns (only used when the country is also named)
TOWN_CC = set('MX US ZA NA MG BR AR BO PE CL EC PY UY CO VE CU DO BW ZW MZ LS SZ AO KE TZ ET SO YE OM SA MA ES PT AU'.split())
seen = {norm(n) for pl in places for n in [pl[0], *pl[1].split('|')] if n}
pp = json.load(open(SRC + 'pp.geojson'))['features']
for f in pp:
    p = f['properties']; a2 = p['iso_a2']
    if a2 not in TOWN_CC or not okname(p['name']) or norm(p['name']) in seen: continue
    lat, lon = p['latitude'], p['longitude']
    places.append([p['name'], p['nameascii'] if p['nameascii'] != p['name'] else '', a2, rnd(lat), rnd(lon), 't'])

json.dump({'source': 'Natural Earth (public domain), plus hand-added succulent regions', 'scale': S, 'land': land, 'lines': lines, 'places': places},
          open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), allow_nan=False)
from collections import Counter
print(len(land), 'countries;', len(places), 'places', Counter(p[-1] for p in places))
