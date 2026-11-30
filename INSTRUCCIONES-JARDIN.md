# Cómo activar las Plantas del Jardín en tu web (GitHub Pages)

## Qué incluye este paquete (`cuaderno-jardin-v2.zip`)
1. `jardin-datos.json`: Todas las zonas y las 21 especies del jardín con diagnóstico, cuidados y ubicaciones.
2. `jardin-loader.js`: Script que carga automáticamente `jardin-datos.json` dentro de la pestaña **Plantas por Especie y Ubicaciones**.

## Pasos para que aparezca en `ludovicarico-pixel.github.io`
1. Sube `jardin-datos.json` y `jardin-loader.js` a la **raíz** de tu repositorio (junto a `index.html` y `app.js`).
2. Abre `index.html` en GitHub (botón lápiz de editar) y añade esta línea justo antes de `</body>` (debajo de `<script src="app.js"></script>`):
   ```html
   <script src="jardin-loader.js"></script>
   ```
3. **Importante sobre las fotos:** Los navegadores web no muestran imágenes `.heic`. Guarda o exporta las fotos del jardín como `.jpg` (`IMG_5337.jpg`, `IMG_5323.jpg`, etc.) y súbelas a la raíz del repositorio. Mientras tanto, la web mostrará una tarjeta limpia con el nombre de cada planta sin iconos rotos.
4. Espera 1-2 minutos a que GitHub Pages actualice y recarga la página (o pulsa **Restablecer** si la caché local tenía datos antiguos).
