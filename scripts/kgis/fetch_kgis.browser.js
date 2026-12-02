// K-GIS layers for Udupi → kgis.json, run from a browser in India.
// K-GIS refuses connections from GitHub's servers, so the monthly workflow can't fetch it.
// To refresh: open https://kgis.ksrsac.in/kgismaps1/rest/services in a browser, paste this whole
// file into the developer console, wait for "done", then save the downloaded kgis.json as data/kgis.json.
// Same layers and output format as scripts/kgis/fetch_kgis.py.
(async () => {
  const LAYERS = [["school", "kgismaps", "Education/Education_New", 1, "education", "School"], ["puc", "kgismaps", "Education/Education_New", 3, "education", "Pre-university college"], ["library", "kgismaps", "Education/Education_New", 4, "education", "Public library"], ["university", "kgismaps", "Education/Education_New", 7, "education", "University"], ["engineering", "kgismaps", "Education/Education_New", 8, "education", "Engineering college"], ["degree_govt", "kgismaps", "Education/Education_New", 9, "education", "Government degree college"], ["degree", "kgismaps", "Education/Education_New", 10, "education", "Degree college"], ["polytechnic", "kgismaps", "Education/Education_New", 12, "education", "Polytechnic"], ["anganwadi", "kgismaps1", "Health/Anganawadi_2026", 0, "education", "Anganwadi"], ["dh", "kgismaps1", "Health/Health", 2, "health", "District hospital"], ["th", "kgismaps1", "Health/Health", 3, "health", "Taluk hospital"], ["chc", "kgismaps1", "Health/Health", 4, "health", "Community health centre"], ["phc", "kgismaps1", "Health/Health", 5, "health", "Primary health centre"], ["subc", "kgismaps1", "Health/Health", 6, "health", "Health sub-centre"], ["hwc", "kgismaps1", "Health/Health", 18, "health", "Health and wellness centre"], ["tertiary", "kgismaps1", "Health/Health", 28, "health", "Tertiary health centre"], ["medcollege", "kgismaps1", "Health/Health", 88, "health", "Medical college"], ["specialty", "kgismaps1", "Health/Health", 92, "health", "Specialty hospital"], ["bloodbank", "kgismaps1", "Health/Health", 38, "health", "Blood bank"], ["ayush", "kgismaps1", "Health/Health", 47, "health", "Ayurveda dispensary"], ["nammaclinic", "kgismaps1", "Health/NammaClinic", 0, "health", "Namma Clinic"], ["bank_rrb", "kgismaps", "Bank/BANK_V3", 1, "money", "Regional rural bank"], ["bank_pub", "kgismaps", "Bank/BANK_V3", 2, "money", "Public sector bank"], ["bank_pvt", "kgismaps", "Bank/BANK_V3", 3, "money", "Private bank"], ["bank_coop", "kgismaps", "Bank/BANK_V3", 4, "money", "Co-operative bank"], ["atm_coop", "kgismaps", "Bank/ATM_V3", 0, "money", "ATM (co-operative)"], ["atm_pvt", "kgismaps", "Bank/ATM_V3", 1, "money", "ATM (private)"], ["atm_pub", "kgismaps", "Bank/ATM_V3", 2, "money", "ATM (public sector)"], ["atm_rrb", "kgismaps", "Bank/ATM_V3", 3, "money", "ATM (regional rural)"], ["police", "kgismaps", "Home/Home_Department", 1, "safety", "Police station"], ["coastal", "kgismaps", "Home/Home_Department", 4, "safety", "Coastal security police"], ["traffic", "kgismaps", "Home/Home_Department", 36, "safety", "Traffic police station"], ["outpost", "kgismaps", "Home/Home_Department", 23, "safety", "Police outpost"], ["fire", "kgismaps", "Home/Home_Department", 57, "safety", "Fire station"], ["flood", "kgismaps2", "Flooding/Flooding", 0, "safety", "Flood-vulnerable location"], ["monument", "kgismaps", "Archaeology/Archeology_V1", 3, "heritage", "Protected monument"], ["museum", "kgismaps", "Archaeology/Archeology_V1", 4, "heritage", "Museum"], ["heritage", "kgismaps", "Archaeology/Archeology_V1", 6, "heritage", "Heritage site"], ["tourist", "kgismaps", "Tourism/Tourism", 7, "heritage", "Tourist site"], ["busstop", "kgismaps2", "Transport/Udupi_Busroute_Stops", 0, "transport", "Bus stop (Udupi city)"], ["ksrtc", "kgismaps2", "Transport/Busstops", 0, "transport", "KSRTC bus stop"], ["busdepot", "kgismaps2", "Transport/Depot", 0, "transport", "Bus depot"], ["rlystation", "kgismaps1", "State_Basemap/State_Basemap_Dynamic", 283, "transport", "Railway station"], ["fishland", "kgismaps2", "CRZ/CRZ", 3, "coast", "Fish landing centre"], ["lighthouse", "kgismaps2", "CRZ/CRZ", 2, "coast", "Lighthouse"], ["ferry", "kgismaps2", "CRZ/CRZ", 4, "coast", "Ferry"], ["dam", "kgismaps1", "State_Basemap/State_Basemap_Dynamic", 273, "water", "Dam"], ["checkdam", "kgismaps1", "State_Basemap/State_Basemap_Dynamic", 272, "water", "Check dam"], ["raingauge", "kgismaps", "WR/Water_Resource", 1, "water", "Rain gauge station"], ["aws", "kgismaps", "WR/Water_Resource", 0, "water", "Automatic weather station"], ["powerstn", "kgismaps1", "State_Basemap/State_Basemap_Dynamic", 280, "water", "Power station"], ["busroute", "kgismaps2", "Transport/Udupi_Busroute_Stops", 1, "lines", "Udupi city bus route"], ["rd_nh", "kgismaps2", "Transport/Road_Line_2023", 2, "lines", "National highway"], ["rd_sh", "kgismaps2", "Transport/Road_Line_2023", 3, "lines", "State highway"], ["rd_mdr", "kgismaps2", "Transport/Road_Line_2023", 4, "lines", "Major district road"], ["rd_other", "kgismaps2", "Transport/Road_Line_2023", 5, "lines", "Other road"], ["tank", "kgismaps", "Tank/Tanks_38", 0, "areas", "Tank"], ["lake", "kgismaps1", "State_Basemap/State_Basemap_Dynamic", 310, "areas", "Tank or lake"], ["reservoir", "kgismaps1", "State_Basemap/State_Basemap_Dynamic", 313, "areas", "Reservoir"]];
  const HOST = 'https://kgis.ksrsac.in/', BBOX = [74.55, 12.95, 75.25, 13.95];
  const geo = await fetch('https://tej24.github.io/udupiciv/data/geo.json').then(r => r.json());
  const RINGS = geo.district;
  const inside = (x, y) => { let c = false; for (const ring of RINGS) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const NAME = /(facilityname|schname|phcname|stationname|bankname|branchname|atmname|sitename|stopname|stop_name|busstop|name)$/i;
  const SKIP = /(district|taluk|village|hobli|ward|division|circle|zone|region|state|dept|department)/i;
  const short = k => k.split('.').pop();
  const pick = a => { for (const [k, v] of Object.entries(a)) { const s = short(k); if (NAME.test(s) && !SKIP.test(s) && v != null && String(v).trim()) return String(v).trim(); } return null; };
  const r5 = v => Math.round(v * 1e5) / 1e5;
  const post = async (url, q) => { for (let i = 0; i < 3; i++) { try { const j = await fetch(url, { method: 'POST', body: new URLSearchParams(q) }).then(r => r.json()); if (j.error) throw new Error(j.error.message); return j; } catch (e) { if (i === 2) throw e; await new Promise(r => setTimeout(r, 3000 * (i + 1))); } } };
  const layers = {}, meta = {}, log = [];
  for (const [key, server, service, lid, group, label] of LAYERS) {
    const kind = group === 'lines' ? 'line' : group === 'areas' ? 'area' : 'point';
    const url = `${HOST}${server}/rest/services/${service}/MapServer/${lid}/query`;
    try {
      const ids = (await post(url, { geometry: BBOX.join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', where: '1=1', returnIdsOnly: 'true', f: 'json' })).objectIds || [];
      const recs = [];
      for (let i = 0; i < ids.length; i += 300) {
        const q = { objectIds: ids.slice(i, i + 300).join(','), outFields: '*', returnGeometry: 'true', outSR: '4326', f: 'json' };
        if (kind !== 'point') q.maxAllowableOffset = '0.0002';
        for (const f of (await post(url, q)).features || []) {
          const g = f.geometry || {}, a = f.attributes || {}, lo = {};
          for (const [k, v] of Object.entries(a)) lo[short(k).toLowerCase()] = v;
          if (kind === 'point') {
            if (g.x == null || !inside(g.x, g.y)) continue;
            const r = { x: r5(g.x), y: r5(g.y), n: pick(a) || label };
            const v = lo.kgisvillageid ?? lo.kgis_village_id; if (v) r.v = String(v);
            for (const k of ['category', 'categoryname', 'healthfacility', 'banktype']) if (lo[k] != null && String(lo[k]).trim()) { r.c = String(lo[k]).trim(); break; }
            for (const k of ['pincode', 'pin_code', 'pin']) if (lo[k]) { r.pin = String(lo[k]).trim().slice(0, 6); break; }
            if (lo.bedcount) r.beds = lo.bedcount;
            recs.push(r);
          } else {
            const parts = kind === 'line' ? g.paths : g.rings; if (!parts) continue;
            if (!parts.some(p => p.filter((_, k) => k % Math.max(1, Math.floor(p.length / 20)) === 0).some(([x, y]) => inside(x, y)))) continue;
            recs.push({ n: pick(a) || label, g: parts.map(p => p.map(([x, y]) => [r5(x), r5(y)])) });
          }
        }
      }
      layers[key] = recs; meta[key] = { label, group, kind, source: `${server}/${service}/${lid}`, in_box: ids.length, in_district: recs.length };
      log.push(`${key} ${ids.length} in box, ${recs.length} in district`);
    } catch (e) { log.push(`${key} FAILED: ${e.message}`); }
  }
  const out = { generated: new Date().toISOString().slice(0, 10), source: 'K-GIS, Karnataka State Remote Sensing Applications Centre (kgis.ksrsac.in)', meta, layers };
  window.__KGIS = out; window.__KGIS_LOG = log;
  if (!window.__KGIS_NO_DOWNLOAD) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' })); a.download = 'kgis.json'; a.click(); }
  console.log('done', log.join('\n'));
})();
