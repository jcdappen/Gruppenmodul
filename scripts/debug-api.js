#!/usr/bin/env node
'use strict';

// Diagnose der ChurchTools-API für den Gruppenfinder.
// Gibt nur Schlüssel, Typen und unkritische Werte aus – keine Personendaten (Logs sind öffentlich).

const BASE_URL = 'https://gemeindekonkordia.church.tools';
const API_BASE = `${BASE_URL}/api`;
const TOKEN    = process.env.CHURCHTOOLS_TOKEN;
if (!TOKEN) { console.error('CHURCHTOOLS_TOKEN fehlt'); process.exit(1); }

async function get(path) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Login ${TOKEN}`, Accept: 'application/json' },
  });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text.slice(0, 200); }
  return { status: res.status, body };
}

const type = v => Array.isArray(v) ? `array(${v.length})` : v === null ? 'null' : typeof v;
const short = v => JSON.stringify(v)?.slice(0, 300);
const RAW = ['weekday', 'targetGroupId', 'ageGroupIds', 'groupCategoryId', 'meetingTime', 'targetGroup', 'ageGroups', 'groupStatus', 'groupStatusId', 'campus', 'campusId'];

async function groupInfo(id) {
  const r = await get(`/groups/${id}`);
  const g = r.body?.data ?? {};
  console.log(`\n=== /groups/${id} → ${r.status}`);
  console.log('Top-Level:', Object.keys(g).map(k => `${k}:${type(g[k])}`).join(', '));
  const info = g.information ?? {};
  console.log('information:', Object.keys(info).map(k => `${k}:${type(info[k])}`).join(', '));
  for (const k of RAW) if (k in info) console.log(`  ${k} =`, short(info[k]));
  for (const k of Object.keys(info)) if (/custom|field/i.test(k)) console.log(`  ${k} (Schlüssel):`, short(Object.keys(info[k] ?? {})));
  for (const k of Object.keys(g)) if (/custom|field/i.test(k)) console.log(`  ${k} (Schlüssel):`, short(Object.keys(g[k] ?? {})));
  const s = g.settings ?? {};
  console.log('settings:', Object.keys(s).join(', '));
  for (const k of ['maxMembers', 'allowWaitinglist', 'isOpenForMembers', 'isPublic', 'isHidden']) if (k in s) console.log(`  settings.${k} =`, short(s[k]));
}

async function main() {
  for (const id of (process.env.GROUP_IDS || '59,8,44,400').split(',')) await groupInfo(id);

  for (const p of ['/masterdata/groups', '/masterdata/group', '/groups/meta', '/groups/ageGroups', '/groups/targetGroups', '/group/types', '/groups/types']) {
    const r = await get(p);
    const d = r.body?.data ?? r.body;
    console.log(`\n=== ${p} → ${r.status}`, r.status < 300 ? 'Schlüssel: ' + short(Object.keys(d ?? {})) : '');
    if (r.status < 300 && d) for (const k of Object.keys(d)) if (/week|day|tag/i.test(k)) console.log(`  ${k}:`, short(d[k]));
  }

  const cals = await get('/calendars');
  const list = cals.body?.data ?? [];
  console.log(`\n=== /calendars → ${cals.status}, ${list.length} Kalender`);
  for (const c of list) console.log(`  [${c.id}] ${c.name ?? c.nameTranslated} · public=${c.isPublic} · keys=${Object.keys(c).join(',')}`);

  const pick = list.filter(c => [33].includes(c.id));
  const from = new Date().toISOString().slice(0, 10);
  const to = new Date(Date.now() + 182 * 864e5).toISOString().slice(0, 10);
  for (const c of pick) {
    let r = await get(`/calendars/appointments?calendar_ids[]=${c.id}&from=${from}&to=${to}`);
    let path = 'calendars/appointments';
    if (r.status >= 300) { r = await get(`/calendars/${c.id}/appointments?from=${from}&to=${to}`); path = `calendars/${c.id}/appointments`; }
    const items = r.body?.data ?? [];
    console.log(`\n=== Termine ${c.name} (${path}) → ${r.status}, ${Array.isArray(items) ? items.length : type(items)}`);
    if (Array.isArray(items) && items.length) {
      const a = items[0];
      console.log('  Termin-Schlüssel:', Object.keys(a).join(', '));
      const base = a.base ?? a.appointment ?? a;
      if (base !== a) console.log('  base-Schlüssel:', Object.keys(base).join(', '));
      const mitBild = items.map(i => i.base ?? i).find(b => b.image);
      if (mitBild) console.log('  image-Aufbau:', JSON.stringify(mitBild.image, (k, v) => typeof v === 'string' && v.length > 120 ? v.slice(0, 120) + '…' : v).slice(0, 1500));
      for (const it of items.slice(0, 25)) {
        const b = it.base ?? it.appointment ?? it;
        console.log(`  - ${b.title ?? b.caption} · ${it.calculated?.startDate ?? b.startDate} · repeatId=${b.repeatId ?? '-'} · image=${b.image ? 'ja' : 'nein'} · address=${b.address ? 'ja' : 'nein'} · desc=${(b.description ?? b.information ?? '').length} · link=${b.link ? 'ja' : 'nein'} · allDay=${b.allDay}`);
      }
    }
  }
}

main().catch(console.error);
