import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Le build produit un unique fichier dist/index.html autonome (ouvrable par double-clic).
export default defineConfig({
  base: './', // chemins relatifs : fonctionne à la racine d'un site ou dans un sous-dossier
  plugins: [react(), viteSingleFile()],
  build: { outDir: process.env.OUT_DIR || 'dist', emptyOutDir: true },
});
