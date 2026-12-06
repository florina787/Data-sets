// GitHub Pages serves 404.html for unknown paths; copying index.html keeps deep links working.
import { copyFileSync, writeFileSync, existsSync } from "node:fs";
if (!existsSync("dist/index.html")) { console.error("dist/index.html missing"); process.exit(1); }
copyFileSync("dist/index.html", "dist/404.html");
writeFileSync("dist/.nojekyll", "");
console.log("postbuild: 404.html and .nojekyll written");
