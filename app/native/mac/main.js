// Mac desktop shell for testing the tablet app on a Mac before installing the APK.
// The built web app (app/dist) is copied next to this file as web/ by .github/workflows/mac.yml.
const { app, BrowserWindow, session } = require('electron');
const path = require('path');

const SMOKE = process.env.GOLAN_SMOKE === '1'; // CI: load the app, check it rendered, quit.

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 800, useContentSize: true, minWidth: 640, minHeight: 400,
    backgroundColor: '#14110f', title: 'Golan Smart Home', show: !SMOKE,
    webPreferences: {
      // The page is a local file, so Shelly devices would see origin "null" and refuse it (CORS),
      // and http:// devices would be mixed content. Turning web security off lets it reach them directly,
      // like the APK does. The window only ever loads the bundled app.
      webSecurity: false,
    },
  });
  win.setAspectRatio(1280 / 800); // the tablet screen, scaled to the window
  win.removeMenu?.();
  // Kiosk layout fills the window; but don't let the app's "full screen on first tap" take over the Mac.
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(perm !== 'fullscreen'));
  win.webContents.on('enter-html-full-screen', () => win.setFullScreen(false));
  // Never navigate away from the app or open other windows.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());

  win.loadFile(path.join(__dirname, 'web', 'index.html'), { query: { kiosk: '' } });

  if (SMOKE) {
    win.webContents.once('did-finish-load', async () => {
      await new Promise((r) => setTimeout(r, 1500));
      const text = await win.webContents.executeJavaScript('document.body.innerText');
      const ok = text.includes('GOLAN SMART HOME');
      console.log(ok ? 'SMOKE OK' : 'SMOKE FAILED: ' + text.slice(0, 200));
      app.exit(ok ? 0 : 1);
    });
    win.webContents.on('did-fail-load', (_e, code, desc) => { console.log('SMOKE FAILED: load', code, desc); app.exit(1); });
  }
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
