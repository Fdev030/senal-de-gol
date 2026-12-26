// Prueba public/js/espn.js contra ESPN y contra los fixtures oficiales 2027 del repo. No toca ninguna base de datos.
// Uso: node scripts/probar-espn.mjs
import { readFileSync, readdirSync } from 'node:fs';
const js = f => import('data:text/javascript;base64,' + Buffer.from(readFileSync(new URL(f, import.meta.url))).toString('base64'));
const { EQUIPOS_ESPN, elegirRonda, convertir, partidosDeFecha } = await js('../public/js/espn.js');
const eq = readFileSync(new URL('../public/js/equipos.js', import.meta.url), 'utf8');
const TA = new Function('return ' + eq.slice(eq.indexOf('TEAM_ASSETS={') + 12, eq.indexOf('};', eq.indexOf('TEAM_ASSETS={')) + 1))();
let mal = 0; const ver = (ok, t) => { console.log((ok ? 'OK    ' : 'FALLA ') + t); if (!ok) mal++; };
const sin = Object.values(EQUIPOS_ESPN).filter(n => !TA[n]); ver(!sin.length, 'todos los nombres tienen escudo ' + sin);
const urls = Object.values(EQUIPOS_ESPN).map(n => TA[n]); ver(new Set(urls).size === urls.length, 'ningún escudo repetido ' + Object.values(EQUIPOS_ESPN).filter((n, i) => urls.indexOf(urls[i]) !== i));
const bajar = async (l, a) => (await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${l}/scoreboard?dates=${a}&limit=1000`)).json()).events;
const [a27, n27, c27, a26, l26, l27, s26] = await Promise.all([['arg.1', 2027], ['arg.2', 2027], ['arg.copa', 2027], ['arg.1', 2026], ['conmebol.libertadores', 2026], ['conmebol.libertadores', 2027], ['conmebol.sudamericana', 2026]].map(x => bajar(...x)));
const pide = (clave, evs, ronda, anio = 2027) => { const r = elegirRonda(clave, evs, ronda, anio); return r.msg ? { fixtures: [], msg: r.msg, nuevos: [], salteados: [] } : convertir(r.eventos, n => !!TA[n]); };
const clave = (a, b) => TA[a] + '|' + TA[b];
const oficial = (md, desde, hasta) => { let t = readFileSync(new URL(md, import.meta.url), 'utf8'); if (desde) t = t.slice(t.indexOf(desde), hasta ? t.indexOf(hasta) : undefined);
  const r = {}; let n; for (const x of t.split('\n')) { const f = x.match(/^### Fecha (\d+)/), p = x.match(/^- (.+?) - (.+?)\s*$/); if (f) r[n = +f[1]] = []; else if (/^#/.test(x)) n = null; else if (p && n) r[n].push(clave(p[1], p[2])); } return r; };
const dirN = new URL('../sql/fixture-primera-nacional-2027/', import.meta.url);
const nacional = Object.fromEntries(readdirSync(dirN).filter(x => /^fecha-\d+\.sql$/.test(x)).map(x => [+x.match(/\d+/)[0], [...readFileSync(new URL(x, dirN), 'utf8').matchAll(/\(\d+, '([^']+)', '([^']+)'\)/g)].map(m => clave(m[1], m[2]))]));
for (const [k, evs, of] of [['apertura', a27, oficial('../docs/fixture-2027.md', '## Apertura', '## Clausura')], ['clausura', a27, oficial('../docs/fixture-2027.md', '## Clausura')], ['nacional_b', n27, nacional]]) {
  const dif = []; for (const n in of) { const e = new Set(pide(k, evs, n).fixtures.map(f => clave(f.equipo_local, f.equipo_visitante))); const faltan = of[n].filter(x => !e.has(x)); if (faltan.length || e.size !== of[n].length) dif.push(`F${n}: ${of[n].length - faltan.length}/${of[n].length}`); }
  ver(Object.keys(of).length > 0 && !dif.length, `${k} 2027 igual al fixture oficial (${Object.keys(of).length} fechas) ${dif.join(', ')}`);
}
ver(pide('apertura', a27, '1').fixtures.every(f => f.goles_local === null), 'sin goles en partidos no jugados');
ver(a27.filter(e => e.competitions[0].timeValid === false).every(e => convertir([e], n => !!TA[n]).fixtures[0].horario === null), 'sin hora confirmada no se inventa horario');
ver(pide('copa_arg', c27, '32avos').fixtures.length === 32, 'Copa Argentina, 32avos: 32');
ver(pide('apertura', a26, 'octavos', 2026).fixtures.length === 8 && pide('clausura', a26, 'final', 2026).fixtures.length === 1, 'octavos y final de la Liga 2026');
ver([1, 6].every(n => pide('libertadores', l26, '' + n, 2026).fixtures.length === 16 && pide('sudamericana', s26, '' + n, 2026).fixtures.length === 16), 'grupos de Libertadores y Sudamericana 2026');
ver(pide('libertadores', l26, 'octavos ida', 2026).fixtures.length === 8 && pide('libertadores', l26, 'octavos vuelta', 2026).fixtures.length === 8, 'octavos de ida y de vuelta');
ver(pide('apertura', a27, '24/01').fixtures.length === 15, 'por día');
ver(!!pide('apertura', a27, 'cualquiera').msg && !!pide('copa_arg', c27, '3').msg, 'ronda mal escrita: avisa');
// Un postergado en el orden por día: tiene que avisar, no traer una fecha mezclada.
const reg = a27.filter(e => e.season.slug === 'torneo-apertura'), post = reg.map(e => e.id === reg[0].id ? { ...e, date: '2027-04-07T20:00Z' } : e);
ver([1, 2, 5].every(n => { const r = partidosDeFecha(post, n); return r === null || new Set(r.flatMap(e => e.competitions[0].competitors.map(c => c.team.id))).size === 30; }), 'con un postergado no mezcla fechas');
const f2 = pide('libertadores', l27, 'fase 2'); console.log('Libertadores 2027, fase 2:', f2.fixtures.length, '| nuevos:', f2.nuevos, '| salteados:', f2.salteados);
process.exit(mal ? 1 : 0);
