/* =========================================================
   ¿Qué Cocino Hoy? — main.js
   Orquestador global: captura de eventos, SessionStorage/
   LocalStorage y renderizado dinámico de tarjetas (DOM).
   ========================================================= */

const STORAGE_KEY = 'current_daily_menu';

const COLUMN_IDS = {
  breakfast: 'breakfastCards',
  lunch: 'lunchCards',
  dinner: 'dinnerCards'
};

// Mapeo de categorías oficiales de TheMealDB -> columnas del menú (2.1.2)
const CATEGORY_MAP = {
  breakfast: ['Breakfast'],
  lunch: ['Beef', 'Chicken', 'Pork', 'Pasta'],
  dinner: ['Vegetarian', 'Seafood', 'Side']
};

// Estado en memoria de las 3 columnas (se refleja en localStorage)
let columnState = {
  breakfast: [],
  lunch: [],
  dinner: []
};

// ---------- Referencias DOM ----------
const searchInput = document.getElementById('searchInput');
const categorySelect = document.getElementById('categorySelect');
const searchBtn = document.getElementById('searchBtn');
const randomMenuBtn = document.getElementById('randomMenuBtn');
const statusMessage = document.getElementById('statusMessage');
const modal = document.getElementById('recipeModal');
const modalContent = document.getElementById('modalContent');

// =========================================================
// Utilidades
// =========================================================

function getColumnForCategory(category) {
  for (const [column, categories] of Object.entries(CATEGORY_MAP)) {
    if (categories.includes(category)) return column;
  }
  return null;
}

function shuffle(array) {
  return [...array].sort(() => Math.random() - 0.5);
}

/** Estima un tiempo de preparación "amigable" y estable para una tarjeta,
 *  ya que TheMealDB no expone tiempos reales de cocción. */
function estimateTime(idMeal) {
  const options = [10, 15, 20, 25, 30, 35, 40];
  const hash = String(idMeal).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return options[hash % options.length];
}

function showStatus(message) {
  if (!message) {
    statusMessage.hidden = true;
    statusMessage.textContent = '';
    return;
  }
  statusMessage.hidden = false;
  statusMessage.textContent = message;
}

function showSkeletons(columns) {
  columns.forEach((col) => {
    const container = document.getElementById(COLUMN_IDS[col]);
    container.innerHTML = `
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
    `;
  });
}

// =========================================================
// Renderizado de tarjetas (Capa de Presentación)
// =========================================================

function renderColumn(column, meals) {
  columnState[column] = meals;
  const container = document.getElementById(COLUMN_IDS[column]);

  if (!meals || meals.length === 0) {
    container.innerHTML = `<p class="empty-column-msg">No se encontraron recetas disponibles.</p>`;
    return;
  }

  container.innerHTML = meals.map((meal) => buildCardHTML(meal, column)).join('');
}

function buildCardHTML(meal, column) {
  const label = { breakfast: 'DESAYUNO', lunch: 'ALMUERZO', dinner: 'CENA' }[column];
  const category = meal.strCategory || label;
  const time = estimateTime(meal.idMeal);

  return `
    <article class="recipe-card" data-id="${meal.idMeal}">
      <div class="recipe-card__image-wrap">
        <img class="recipe-card__image" src="${meal.strMealThumb}" alt="${meal.strMeal}" loading="lazy">
        <span class="recipe-card__time">⏱ ${time} min</span>
      </div>
      <div class="recipe-card__body">
        <span class="recipe-card__category">${category}</span>
        <h3 class="recipe-card__title">${meal.strMeal}</h3>
        <button class="recipe-card__btn" type="button" data-view-recipe="${meal.idMeal}">
          Ver receta
        </button>
      </div>
    </article>
  `;
}

// =========================================================
// Persistencia local (3.4 — NFR-03)
// =========================================================

function persistCurrentMenu() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(columnState));
  } catch (error) {
    console.error('[main.js] No se pudo guardar el menú en localStorage:', error);
  }
}

function loadPersistedMenu() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const hasData = ['breakfast', 'lunch', 'dinner'].some((c) => (parsed[c] || []).length > 0);
    return hasData ? parsed : null;
  } catch (error) {
    console.error('[main.js] No se pudo leer el localStorage:', error);
    return null;
  }
}

// =========================================================
// Flujos principales (2.2 / 3.3 — Diagrama de flujo)
// =========================================================

/** Carga inicial: si hay un menú guardado en localStorage, lo reutiliza
 *  para evitar consultas redundantes a la API (Beneficio de Diseño, 3.4). */
async function initMenu() {
  const persisted = loadPersistedMenu();
  if (persisted) {
    renderColumn('breakfast', persisted.breakfast);
    renderColumn('lunch', persisted.lunch);
    renderColumn('dinner', persisted.dinner);
    return;
  }
  await loadDefaultMenu();
}

/** Menú por defecto al primer ingreso: una categoría representativa por columna. */
async function loadDefaultMenu() {
  showSkeletons(['breakfast', 'lunch', 'dinner']);
  showStatus(null);

  const [breakfast, lunch, dinner] = await Promise.all([
    MealAPI.filterByCategory('Breakfast'),
    MealAPI.filterByCategory('Chicken'),
    MealAPI.filterByCategory('Seafood')
  ]);

  renderColumn('breakfast', shuffle(breakfast).slice(0, 3));
  renderColumn('lunch', shuffle(lunch).slice(0, 3));
  renderColumn('dinner', shuffle(dinner).slice(0, 3));
  persistCurrentMenu();
}

/** RF-04: Generador de menú completo aleatorio (3 llamadas paralelas a random.php). */
async function handleRandomMenu() {
  showSkeletons(['breakfast', 'lunch', 'dinner']);
  showStatus(null);
  randomMenuBtn.disabled = true;

  try {
    const [m1, m2, m3] = await Promise.all([
      MealAPI.getRandomMeal(),
      MealAPI.getRandomMeal(),
      MealAPI.getRandomMeal()
    ]);

    renderColumn('breakfast', m1 ? [m1] : []);
    renderColumn('lunch', m2 ? [m2] : []);
    renderColumn('dinner', m3 ? [m3] : []);

    if (!m1 && !m2 && !m3) {
      showStatus('No se encontraron recetas disponibles.');
    } else {
      persistCurrentMenu();
    }
  } finally {
    randomMenuBtn.disabled = false;
  }
}

/** RF-01 / RF-02 / RF-03: búsqueda combinada (texto/ingrediente + categoría). */
async function handleSearch() {
  const term = searchInput.value.trim();
  const category = categorySelect.value;

  if (!term && !category) {
    showStatus('Ingresa el nombre de un platillo, un ingrediente, o selecciona una categoría.');
    return;
  }

  showStatus(null);
  searchBtn.disabled = true;

  try {
    let meals = [];

    if (category && !term) {
      // RF-02: filtro por categoría directo
      meals = await MealAPI.filterByCategory(category);
      const targetColumn = getColumnForCategory(category) || 'lunch';

      if (meals.length === 0) {
        showStatus('No se encontraron recetas disponibles.');
        return;
      }
      renderColumn(targetColumn, meals.slice(0, 6));
      persistCurrentMenu();
      return;
    }

    // RF-01: búsqueda por nombre
    meals = await MealAPI.searchByName(term);

    // RF-03 (fallback): si no hay coincidencias por nombre, se intenta por ingrediente único
    if (meals.length === 0) {
      meals = await MealAPI.filterByIngredient(term);
    }

    if (meals.length === 0) {
      showStatus('No se encontraron recetas disponibles.');
      return;
    }

    // Distribución según mapeo de categorías (3.3 — Diagrama de Flujo)
    const buckets = { breakfast: [], lunch: [], dinner: [] };
    const hasCategoryInfo = Boolean(meals[0].strCategory);

    if (hasCategoryInfo) {
      meals.forEach((meal) => {
        const col = getColumnForCategory(meal.strCategory) || 'lunch';
        buckets[col].push(meal);
      });
    } else {
      // filter.php?i= no retorna strCategory: se distribuye de forma equitativa
      const columns = ['breakfast', 'lunch', 'dinner'];
      meals.forEach((meal, index) => buckets[columns[index % 3]].push(meal));
    }

    Object.entries(buckets).forEach(([col, colMeals]) => {
      if (colMeals.length > 0) renderColumn(col, colMeals.slice(0, 6));
    });

    persistCurrentMenu();
  } finally {
    searchBtn.disabled = false;
  }
}

// =========================================================
// Modal — "Ver Receta" (TC04)
// =========================================================

async function openRecipeModal(idMeal) {
  modal.hidden = false;
  modal.setAttribute('aria-hidden', 'false');
  modalContent.innerHTML = `<div class="skeleton-card" style="height:300px;margin:24px;"></div>`;

  const meal = await MealAPI.getMealById(idMeal);

  if (!meal) {
    modalContent.innerHTML = `
      <div class="modal__content-body">
        <p>No se encontraron recetas disponibles para este platillo.</p>
      </div>
    `;
    return;
  }

  const ingredients = MealAPI.extractIngredients(meal);

  modalContent.innerHTML = `
    <img src="${meal.strMealThumb}" alt="${meal.strMeal}">
    <div class="modal__content-body">
      <h2 id="modalTitle">${meal.strMeal}</h2>
      <div class="modal__meta">
        ${meal.strCategory ? `<span>${meal.strCategory}</span>` : ''}
        ${meal.strArea ? `<span>${meal.strArea}</span>` : ''}
      </div>
      <h3>Ingredientes</h3>
      <ul class="modal__ingredients">
        ${ingredients.map((i) => `<li>${i}</li>`).join('')}
      </ul>
      <h3>Preparación</h3>
      <p class="modal__instructions">${meal.strInstructions}</p>
    </div>
  `;
}

function closeRecipeModal() {
  modal.hidden = true;
  modal.setAttribute('aria-hidden', 'true');
  modalContent.innerHTML = '';
}

// =========================================================
// Captura de eventos (2.1 — Header UI/UX)
// =========================================================

searchBtn.addEventListener('click', handleSearch);

searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') handleSearch();
});

randomMenuBtn.addEventListener('click', handleRandomMenu);

// Delegación de eventos para los botones "Ver Receta" dentro de las 3 columnas
document.querySelector('.menu-grid').addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-view-recipe]');
  if (trigger) {
    openRecipeModal(trigger.dataset.viewRecipe);
  }
});

// Cierre del modal (overlay, botón X, tecla Escape)
document.querySelectorAll('[data-close-modal]').forEach((el) => {
  el.addEventListener('click', closeRecipeModal);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !modal.hidden) closeRecipeModal();
});

// =========================================================
// Inicio de la aplicación
// =========================================================

document.addEventListener('DOMContentLoaded', initMenu);
