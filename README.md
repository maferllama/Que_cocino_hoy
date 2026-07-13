# ¿Qué Cocino Hoy? 🍴

Plataforma web estática (HTML5 + CSS3 + JavaScript vanilla) para armar el menú del día
(Desayuno / Comida / Cena) consumiendo la API pública y gratuita de
[TheMealDB](https://www.themealdb.com/api.php).

## Cómo correrlo

No requiere build ni backend. Basta con servir la carpeta como sitio estático:

- **Opción rápida:** abre `index.html` con la extensión "Live Server" de VS Code.
- **Opción alterna:** `npx serve .` o cualquier servidor estático de tu preferencia.

## Estructura

```
que-cocino-hoy/
├── index.html        Documento principal y contenedor de la UI web
├── README.md          Este archivo
├── css/
│   └── styles.css    Estilos globales, variables de color y grid responsiva
├── js/
│   ├── main.js        Orquestador global, captura de eventos y localStorage
│   └── api.js          Capa de abstracción de red (fetch a TheMealDB)
└── assets/
    └── icons/          Iconografía de apoyo (lupa, categorías, dados)
```

## Endpoints consumidos

| Requisito | Endpoint |
|---|---|
| RF-01 Búsqueda por nombre | `GET /search.php?s={nombre}` |
| RF-02 Filtro por categoría | `GET /filter.php?c={categoria}` |
| RF-03 Filtro por ingrediente | `GET /filter.php?i={ingrediente}` |
| RF-04 Plato aleatorio | `GET /random.php` |
| Detalle de receta (modal) | `GET /lookup.php?i={idMeal}` |

## Persistencia

El último menú generado se guarda en `localStorage` bajo la clave `current_daily_menu`,
evitando llamadas redundantes a la API si el usuario recarga la página (ver sección 3.4
del documento de ciclo de vida).

## Notas

- Sin backend ni base de datos: arquitectura 100% cliente (`$0.00 USD` de presupuesto).
- Responsive: el grid de 3 columnas colapsa a 1 columna en viewports ≤ 900px.
- Compatible con Chromium, WebKit y Gecko (sin APIs experimentales).
