// Desktop window for the game in game/. The same files also run in any browser.
const { app, BrowserWindow } = require('electron');
const path = require('path');
const smoke = process.argv.includes('--smoke'); // used by the build to prove the packaged app starts

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1280, height: 820, minWidth: 420, minHeight: 560, backgroundColor: '#0d2126', show: !smoke });
  // The default menu would reload or close the game on Ctrl+R and Ctrl+W. Mac needs its menu for Cmd+Q.
  if (process.platform !== 'darwin') win.removeMenu();
  win.webContents.on('before-input-event', (e, k) => {
    if (k.type === 'keyDown' && k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  try {
    await win.loadFile(path.join(__dirname, 'game', 'index.html'));
    if (smoke) {
      const s = await win.webContents.executeJavaScript("for (const c of 'start') TA.type(c); [TA.s.screen, TA.s.rocks.length, document.querySelectorAll('.lv').length].join()");
      console.log('smoke', s);
      app.exit(s === 'menu,1,10' ? 0 : 1);
    }
  } catch (err) { console.error(err); app.exit(1); }
});
app.on('window-all-closed', () => app.quit());
