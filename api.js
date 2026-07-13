/* =========================================================
   ¿Qué Cocino Hoy? — api.js
   Capa de abstracción de red (Fetch a TheMealDB)
   Todas las funciones son async y devuelven un arreglo de
   "meal objects" ya normalizado, o [] si no hay resultados.
   ========================================================= */

const MealAPI = (() => {
  const BASE_URL = 'https://www.themealdb.com/api/json/v1/1';

  /**
   * Wrapper genérico de fetch con manejo de errores (TC02).
   * @param {string} url
   * @returns {Promise<object|null>}
   */
  async function safeFetch(url) {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      return data;
    } catch (error) {
      console.error(`[MealAPI] Error consultando ${url}:`, error);
      return null;
    }
  }

  /**
   * RF-01: Búsqueda textual por nombre de receta.
   * GET /search.php?s={nombre_receta}
   */
  async function searchByName(name) {
    const data = await safeFetch(`${BASE_URL}/search.php?s=${encodeURIComponent(name)}`);
    return data?.meals ?? [];
  }

  /**
   * RF-02: Filtro por categoría gastronómica.
   * GET /filter.php?c={categoria_seleccionada}
   */
  async function filterByCategory(category) {
    const data = await safeFetch(`${BASE_URL}/filter.php?c=${encodeURIComponent(category)}`);
    return data?.meals ?? [];
  }

  /**
   * RF-03: Búsqueda por ingrediente único.
   * GET /filter.php?i={ingrediente_principal}
   */
  async function filterByIngredient(ingredient) {
    const data = await safeFetch(`${BASE_URL}/filter.php?i=${encodeURIComponent(ingredient)}`);
    return data?.meals ?? [];
  }

  /**
   * RF-04: Disparador culinario aleatorio.
   * GET /random.php
   */
  async function getRandomMeal() {
    const data = await safeFetch(`${BASE_URL}/random.php`);
    return data?.meals?.[0] ?? null;
  }

  /**
   * Detalle completo de una receta por ID (usado en el Modal "Ver Receta").
   * GET /lookup.php?i={idMeal}
   */
  async function getMealById(id) {
    const data = await safeFetch(`${BASE_URL}/lookup.php?i=${encodeURIComponent(id)}`);
    return data?.meals?.[0] ?? null;
  }

  /**
   * Extrae la lista de ingredientes + medidas de un meal object completo
   * (lookup.php trae strIngredient1..20 / strMeasure1..20).
   */
  function extractIngredients(meal) {
    const ingredients = [];
    for (let i = 1; i <= 20; i++) {
      const ingredient = meal[`strIngredient${i}`];
      const measure = meal[`strMeasure${i}`];
      if (ingredient && ingredient.trim() !== '') {
        ingredients.push(`${measure ? measure.trim() : ''} ${ingredient.trim()}`.trim());
      }
    }
    return ingredients;
  }

  return {
    searchByName,
    filterByCategory,
    filterByIngredient,
    getRandomMeal,
    getMealById,
    extractIngredients
  };
})();
