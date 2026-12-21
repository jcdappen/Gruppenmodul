#!/usr/bin/env node
'use strict';

// Diagnose: Über welchen Endpunkt liefert ChurchTools die Tags einer Gruppe?
// Gibt nur Status, Schlüssel und Tag-Namen aus – keine Personendaten (Logs sind öffentlich).

const BASE_URL = 'https://gemeindekonkordia.church.tools';
const API_BASE = `${BASE_URL}/api`;
const TOKEN    = process.env.CHURCHTOOLS_TOKEN;
if (!TOKEN) { console.error('CHURCHTOOLS_TOKEN fehlt'); process.exit(1); }

const GROUP_ID = process.env.GROUP_ID || '59'; // Begrüßungsdienst (hat Tags)

async function get(path) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Login ${TOKEN}`, Accept: 'application/json' },
  });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text.slice(0, 200); }
  return { status: res.status, body };
}

const names = v => {
  const items = v?.data ?? v;
  return Array.isArray(items) ? items.map(t => t?.name ?? t).slice(0, 20) : typeof items;
};

async function main() {
  const probes = [
    `/groups/${GROUP_ID}/tags`,
    `/tags/group/${GROUP_ID}`,
    `/tags/groups/${GROUP_ID}`,
    `/groups/${GROUP_ID}/tags?type=group`,
    `/tags?type=group`,
    `/tags/group`,
  ];
  for (const p of probes) {
    const r = await get(p);
    console.log(`GET ${p} → ${r.status}`, r.status < 300 ? JSON.stringify(names(r.body)) : JSON.stringify(r.body?.message ?? r.body).slice(0, 200));
  }

  const detail = await get(`/groups/${GROUP_ID}`);
  const g = detail.body?.data ?? {};
  console.log(`GET /groups/${GROUP_ID} → ${detail.status}, Schlüssel:`, Object.keys(g).join(', '));
  for (const k of Object.keys(g)) if (/tag/i.test(k)) console.log(`  ${k}:`, JSON.stringify(names(g[k])));
  if (g.information) for (const k of Object.keys(g.information)) if (/tag/i.test(k)) console.log(`  information.${k}:`, JSON.stringify(names(g.information[k])));

  const list = await get(`/groups?ids[]=${GROUP_ID}&include[]=tags`);
  const lg = list.body?.data?.[0] ?? {};
  console.log(`GET /groups?ids[]=${GROUP_ID}&include[]=tags → ${list.status}, Schlüssel:`, Object.keys(lg).join(', '));
  if (lg.tags) console.log('  tags:', JSON.stringify(names(lg.tags)));
}

main().catch(console.error);
