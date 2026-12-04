# Logo de Tanteo: «Palotes»

Cuatro palotes de tinta tachados por uno rojo sobre amarillo de etiqueta.

Colores: amarillo `#F6C844`, tinta `#1B1712`, rojo `#CF2236`.

## Archivos

| Archivo | Uso |
|---|---|
| `tanteo-logo.svg` | Logo principal con esquinas redondeadas (favicon SVG, cabecera del juego) |
| `tanteo-logo-cuadrado.svg` | Cuadrado a sangre, sin redondear (iOS redondea por su cuenta) |
| `tanteo-logo-maskable.svg` | Versión con el dibujo dentro de la zona segura, para iconos «maskable» de Android |
| `tanteo-palotes-sin-fondo.svg` | Solo los palotes, sin fondo, para usar dentro de la interfaz |
| `favicon.ico` | Favicon clásico (16, 32 y 48 px) |
| `png/icon-16.png` … `png/icon-512.png` | Iconos PNG redondeados |
| `png/apple-touch-icon.png` | Icono de 180 px para la pantalla de inicio del iPhone |
| `png/icon-maskable-192.png`, `png/icon-maskable-512.png` | Iconos maskable para Android |
| `og-tanteo.png` | Imagen de 1200×630 para la vista previa al compartir (Open Graph y Twitter) |
| `og-tanteo.html` | Fuente de la imagen anterior: ábrela en Chrome a 1200×630 y haz una captura |

## Instrucciones para Claude Code

Copia los archivos en la carpeta de iconos del proyecto (por ejemplo, `icons/`) y añade al `<head>` de `index.html`:

```html
<link rel="icon" href="icons/favicon.ico" sizes="any">
<link rel="icon" href="icons/tanteo-logo.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icons/png/apple-touch-icon.png">
<meta name="theme-color" content="#F6C844">
```

Y en `manifest.webmanifest`:

```json
"icons": [
  { "src": "icons/png/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
  { "src": "icons/png/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
  { "src": "icons/png/icon-maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable" },
  { "src": "icons/png/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
],
"theme_color": "#F6C844",
"background_color": "#F6C844"
```

Sustituye también el logo de la cabecera del juego (la etiqueta con «≈» del prototipo) por `tanteo-logo.svg`.
