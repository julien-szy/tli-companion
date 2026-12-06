// Fenêtres de la lecture de commande Sandlord (sandocr.js) : la fenêtre cachée de capture et celle du choix des
// zones. Seulement ce dont elles ont besoin : identifiant de la fenêtre du jeu, OCR d'un tampon, icônes de l'app.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sandocr', {
  onJob: (cb) => ipcRenderer.on('sandocr:job', (_e, job) => cb(job)),
  done: (id, res) => ipcRenderer.send('sandocr:done', id, res),
  ocr: (px, w, h) => ipcRenderer.invoke('sandocr:ocr', px, w, h),
  icons: () => ipcRenderer.invoke('sandocr:icons'),
  source: () => ipcRenderer.invoke('sandocr:source'),
  lang: () => ipcRenderer.invoke('sandocr:lang'),
  pickSave: (zones) => ipcRenderer.invoke('sandocr:pickSave', zones),
  pickClose: () => ipcRenderer.invoke('sandocr:pickClose'),
});
