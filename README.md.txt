# 🎮 RRJuegos – Plataforma de Juegos Online Premium

<div align="center">

![RRJuegos Banner](assets/images/hero-banner.jpg)

**La plataforma gaming más completa de 2026**

[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-0066ff?style=for-the-badge&logo=github)](https://pages.github.com)
[![PWA Ready](https://img.shields.io/badge/PWA-Ready-00d4ff?style=for-the-badge)](https://web.dev/progressive-web-apps/)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

</div>

---

## ✨ Características

- 🎨 **Diseño oscuro premium** con azul eléctrico y cyan como acentos
- ⚡ **Animaciones 60 FPS** — partículas, hover, ripple, fade-in
- 🔊 **Audio interactivo** generado por Web Audio API (sin archivos externos)
- 🔍 **Búsqueda instantánea** con dropdown en tiempo real
- 🏷️ **Filtros por categoría** con pills animadas
- ❤️ **Favoritos** persistidos en LocalStorage
- 🕐 **Historial** de los últimos 10 juegos jugados
- 📱 **Totalmente responsive** — móvil, tablet, escritorio
- 🔄 **PWA** — instalable, funciona offline
- ♿ **Accesible** — keyboard navigation, ARIA labels, reduced motion

---

## 📁 Estructura de archivos

```
RRJuegos/
├── index.html           # Página principal
├── game.html            # Página de juego individual
├── style.css            # Estilos completos
├── script.js            # Lógica completa de la app
├── games.json           # Catálogo de juegos (editable)
├── manifest.json        # PWA manifest
├── service-worker.js    # Cache offline
├── README.md            # Este archivo
└── assets/
    ├── images/
    │   ├── logo.png
    │   ├── favicon.png
    │   ├── hero-banner.jpg
    │   ├── icon-192.png
    │   ├── icon-512.png
    │   └── [slug].jpg   # Thumbnails de juegos
    └── sounds/
        ├── click.mp3
        ├── hover.mp3
        ├── pop.mp3
        └── success.mp3
```

---

## 🚀 Despliegue en GitHub Pages

### Método 1 – GitHub.com (recomendado)

1. Crea un repositorio en GitHub (ej: `rrjuegos`)
2. Sube todos los archivos:
   ```bash
   git init
   git add .
   git commit -m "🎮 RRJuegos v1.0"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/rrjuegos.git
   git push -u origin main
   ```
3. Ve a **Settings → Pages → Source → Deploy from branch → main / (root)**
4. ✅ Tu web estará en: `https://TU_USUARIO.github.io/rrjuegos/`

### Método 2 – GitHub Desktop

1. Arrastra la carpeta a GitHub Desktop
2. Haz commit y push
3. Activa Pages en Settings

---

## ➕ Añadir juegos

Edita `games.json` y añade una entrada siguiendo este esquema:

```json
{
  "id": 25,
  "name": "Nombre del Juego",
  "slug": "nombre-del-juego",
  "description": "Descripción breve del juego.",
  "category": "Acción",
  "tags": ["acción", "multijugador"],
  "image": "assets/images/nombre-del-juego.jpg",
  "url": "https://url-del-juego.com/",
  "featured": false,
  "new": true,
  "rating": 4.5,
  "plays": 10000
}
```

**Categorías disponibles:**
`Acción` · `Puzzle` · `Multijugador` · `Deportes` · `Aventura` · `Arcade` · `Estrategia` · `Palabras`

**Thumbnail:** Crea una imagen `slug.jpg` de 400×250px y colócala en `assets/images/`.

---

## 🎨 Personalización

### Colores (style.css → `:root`)
```css
--accent-blue:  #0066ff;   /* Color principal */
--accent-cyan:  #00d4ff;   /* Color secundario */
--bg-void:      #0a0a0f;   /* Fondo profundo */
```

### Partículas (script.js → `CONFIG`)
```js
PARTICLE_COUNT: 55,   // Número de partículas
POPULAR_LIMIT:  8,    // Juegos en sección Popular
NEW_LIMIT:      4,    // Juegos en sección Nuevos
```

---

## 🧩 Categorías

| Emoji | Categoría | Descripción |
|-------|-----------|-------------|
| ⚡ | Acción | Shooters, runners, plataformas |
| 🧩 | Puzzle | Lógica, números, palabras |
| 👥 | Multijugador | Juegos .io y online |
| ⚽ | Deportes | Coches, baloncesto, deportes |
| 🗺️ | Aventura | Exploración y sandbox |
| 🕹️ | Arcade | Clásicos retro |
| ♟️ | Estrategia | Ajedrez, táctica |
| 📝 | Palabras | Vocabulario, crucigramas |

---

## ⌨️ Atajos de teclado

| Tecla | Acción |
|-------|--------|
| `Ctrl/Cmd + K` | Enfocar búsqueda |
| `Escape` | Cerrar dropdown |
| `Enter` | Buscar / confirmar |
| `Tab` | Navegar por teclado |

---

## 🔧 Tecnologías

- **HTML5** semántico con ARIA
- **CSS3** custom properties, grid, flexbox, animations
- **Vanilla JavaScript** ES2020+ (sin frameworks)
- **Web Audio API** para efectos de sonido
- **Canvas API** para partículas
- **IntersectionObserver** para scroll reveal
- **Service Worker** para PWA offline
- **LocalStorage** para persistencia

---

## 📊 Rendimiento

- ✅ Sin dependencias externas (solo Google Fonts)
- ✅ Imágenes optimizadas con lazy loading
- ✅ CSS y JS minificables
- ✅ Service Worker con cache-first strategy
- ✅ Reduced motion respetado
- ✅ Compatible con Chrome, Firefox, Safari, Edge

---

## 📄 Licencia

MIT © 2026 RRJuegos — Hecho con ❤️ para los gamers.

> Los juegos enlazados pertenecen a sus respectivos creadores y plataformas.
