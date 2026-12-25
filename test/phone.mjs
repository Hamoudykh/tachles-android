// On a virtual phone: the app opens the live web app, opens again without internet, and updates itself to a newer APK.
// First: test/apks.sh, a running emulator, and playwright (npm i -g playwright, NODE_PATH=$(npm root -g)).
import {execFileSync} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
const {_android} = createRequire(import.meta.url)('playwright');
const PKG = 'com.tachlesit.app', SLOW = +(process.env.SLOW || 1), adb = (...a) => execFileSync('adb', a, {encoding: 'utf8', timeout: 6e4 * SLOW});
const sleep = ms => new Promise(ok => setTimeout(ok, ms)), shot = n => process.env.SHOTS && phone.screenshot({path: `${process.env.SHOTS}/${n}.png`});
let n = 0; const ok = (c, t) => { if (!c) throw Error('FAILED: ' + t); console.log(`ok ${++n} ${t}`); };
/** Waits until f gives something, up to 60 seconds. */
const until = async (f, t) => { for (const end = Date.now() + 6e4 * SLOW; Date.now() < end; await sleep(1000)) { const r = await Promise.race([Promise.resolve().then(f).catch(() => null), sleep(2e4)]); if (r) return r; } throw Error('FAILED: no ' + t); };
const version = () => +/versionCode=(\d+)/.exec(adb('shell', 'dumpsys', 'package', PKG))?.[1];
/** Taps a button of Android itself by its text. */
const tap = (re, t) => until(() => { const x = adb('exec-out', 'uiautomator', 'dump', '/dev/tty'), m = [...x.matchAll(/<node [^>]*>/g)].map(y => y[0]).find(y => re.test(/ text="([^"]*)"/.exec(y)[1])); if (!m) return; const [a, b, c, d] = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(m).slice(1).map(Number); adb('shell', 'input', 'tap', String((a + c) / 2), String((b + d) / 2)); return true; }, t);

// Only an administrator of the phone may hand it a message. The switch cuts the connection for a moment.
await until(() => { if (adb('shell', 'id', '-u').trim() === '0') return true; adb('root'); }, 'administrator access');
const srv = createServer((q, r) => { r.writeHead(200, {'Content-Type': 'application/vnd.android.package-archive'}); createReadStream('dist-test/v9.apk').pipe(r); }).listen(8000, '127.0.0.1');
const phone = await until(async () => (await _android.devices())[0], 'phone'); phone.setDefaultTimeout(6e4 * SLOW);
process.on('uncaughtException', async e => { console.error(e); await Promise.race([shot('failed')?.catch(() => {}), sleep(2e4)]); process.exit(1); });
setTimeout(() => { throw Error('FAILED: longer than 15 minutes'); }, 9e5).unref();
// A phone that has just started is busy for a while and shows messages about it over the app.
adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1'); adb('shell', 'svc', 'power', 'stayon', 'true'); await until(() => +adb('shell', 'cat', '/proc/loadavg').split(' ')[0] < 4, 'calm phone').catch(e => console.log(e.message + ', going on'));
/** The page of the running app. Right after a restart Playwright can still hold the old, closed one. */
const page = () => until(async () => { const q = await (await phone.webView({pkg: PKG})).page(); q.setDefaultTimeout(6e4 * SLOW); return !q.isClosed() && q; }, 'page of the app');
const open = () => { adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`); return page(); }, close = () => { adb('shell', 'am', 'force-stop', PKG); return until(() => p.isClosed(), 'end of the app'); };
const offline = on => { adb('shell', 'cmd', 'connectivity', 'airplane-mode', on ? 'enable' : 'disable'); if (process.env.WEB) { adb('reverse', 'tcp:4173', 'tcp:4173'); if (on) adb('reverse', '--remove', 'tcp:4173'); } };

try { adb('uninstall', PKG); } catch { /* not there yet */ }
adb('reverse', 'tcp:8000', 'tcp:8000'); adb('install', 'dist-test/v1.apk'); adb('shell', 'pm', 'grant', PKG, 'android.permission.POST_NOTIFICATIONS');

offline(true); let p = await open(); await p.getByRole('button', {name: 'Try again'}).waitFor(); await shot('a-first-offline'); ok(true, 'the very first time without internet the app says that it needs it once');
offline(false); await sleep(3000 * SLOW); await until(async () => { if (await p.locator('input[type=password]').isVisible()) return true; await p.getByRole('button', {name: 'Try again'}).click({timeout: 2000}); }, 'sign-in page'); await shot('b-online'); ok(true, 'with internet it opens the live web app');
ok(await p.evaluate(() => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('BackgroundGeolocation')), 'the web app can use the location service of the phone');
ok((await p.evaluate(() => Capacitor.Plugins.Shell.info())).version === 1, 'the web app knows which Android version is installed');
// Google gives this phone an address for messages. Then one arrives as Google would hand it over: with the app in the background, and with the app closed.
const token = await p.evaluate(() => new Promise(async (ok, no) => { const P = Capacitor.Plugins.PushNotifications; P.addListener('registration', t => ok(t.value)); P.addListener('registrationError', e => no(Error(e.error))); await P.createChannel({id: 'jobs', name: 'Jobs', importance: 4, vibration: true}); P.register(); })); ok(token.length > 100, 'Google gives the phone an address for messages');
const ring = (id, title) => adb('shell', `am broadcast -a com.google.android.c2dm.intent.RECEIVE -n ${PKG}/com.google.firebase.iid.FirebaseInstanceIdReceiver --es google.message_id ${id} --es from 888099118503 --es gcm.n.e 1 --es gcm.n.title '${title}' --es gcm.n.body 'Thu 7 Jan 10:00, Haifa' --es gcm.n.android_channel_id jobs --es gcm.n.tag ${id} --es url '#/work/${id}'`);
const shows = title => until(() => adb('shell', 'dumpsys', 'notification', '--noredact').includes(title), 'message on the screen');
for (const [id, how] of [['m1', 'in the background'], ['m2', 'closed']]) {
  adb('shell', 'input', 'keyevent', 'HOME'); if (id === 'm2') { await sleep(1000); adb('shell', 'am', 'kill', PKG); await until(() => p.isClosed(), 'end of the app'); }
  ring(id, 'New job: ' + id); await shows('New job: ' + id); adb('shell', 'cmd', 'statusbar', 'expand-notifications'); await sleep(1500 * SLOW); await shot('n-' + id); await tap(new RegExp('New job: ' + id), 'message to tap');
  p = await page(); await p.waitForFunction(h => location.hash === h, '#/work/' + id); ok(true, `with the app ${how}, the message shows, and a tap opens the job`);
}
await until(() => p.evaluate(async () => (await (await caches.open('tachles-1')).keys()).length > 3), 'stored copy of the app');
await close(); offline(true); p = await open(); await p.locator('input[type=password]').waitFor(); await shot('c-later-offline'); ok(true, 'without internet the app still opens');

offline(false); await p.evaluate(() => { Capacitor.Plugins.Shell.update(); });
await tap(/^Settings$/, 'question about installing from this app'); await shot('d-allow'); await tap(/Allow from this source/, 'switch to allow it'); adb('shell', 'input', 'keyevent', 'BACK');
await tap(/^Update$/i, 'install window'); await until(() => version() === 9, 'version 9'); await shot('e-updated'); ok(true, 'the app downloads the newer APK and Android installs it');
await tap(/^Open$/i, 'open button'); await until(() => p.isClosed(), 'end of the old version'); p = await page(); await p.locator('input[type=password]').waitFor(); ok((await p.evaluate(() => Capacitor.Plugins.Shell.info())).version === 9, 'the new version opens');
console.log('ALL ' + n + ' CHECKS PASSED'); await phone.close(); srv.close(); process.exit(0);
