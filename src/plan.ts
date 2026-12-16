import rawMenu from '@menu';

type Ingredient = { ingredient: string; measure: string; referenceQuantity: number };
type Addition = { recipeId: string; name: string; ingredient: Ingredient & { proteinG: number }; instruction: string };
type Recipe = { name: string; time: string; ingredients: Ingredient[]; steps: string[] };
type CatalogEntry = { name: string; unit: string; group: string };
type Menu = {
  isDemo: boolean;
  days: { day: number; cost: string; base: number; ids: string[]; examples: { addedG: number; additions: Addition[] }[] }[];
  recipes: Record<string, Recipe>;
  catalog: Record<string, CatalogEntry>;
};

export const menu: Menu = rawMenu;
export const product = 'Come bien toda la semana';
const meals = ['Desayuno', 'Almuerzo', 'Cena'];
const groups = ['Proteínas y lácteos', 'Cereales y menestras', 'Vegetales frutas y tubérculos', 'Despensa'];
const groupNames: Record<string, string> = { 'Vegetales frutas y tubérculos': 'Frutas, vegetales y raíces' };
const round = (value: number) => Math.round(value * 10) / 10;
const numberFormat = new Intl.NumberFormat('es-PA', { maximumFractionDigits: 2 });
export const format = (value: number) => numberFormat.format(value);

export function makePlan(weight: number) {
  const target = weight * 1.5;
  const shopping = new Map<string, number>();
  const week = menu.days.map(day => {
    const options = [...day.examples].sort((a, b) => a.addedG - b.addedG);
    const selected = options.find(option => day.base + option.addedG + 1e-9 >= target) ?? options.at(-1);
    const additions = day.base >= target ? [] : selected?.additions ?? [];
    const total = round(day.base + additions.reduce((sum, item) => sum + item.ingredient.proteinG, 0));
    const recipes = day.ids.map((id, index) => {
      const recipe = menu.recipes[id];
      const extras = additions.filter(addition => addition.recipeId === id);
      for (const item of [...recipe.ingredients, ...extras.map(a => a.ingredient)]) {
        const key = item.ingredient;
        if (key !== 'agua') shopping.set(key, (shopping.get(key) ?? 0) + item.referenceQuantity);
      }
      return { ...recipe, meal: meals[index], extras };
    });
    return { number: day.day, cost: day.cost, total, missing: Math.max(0, Math.ceil((target - total - 1e-9) * 10) / 10), recipes };
  });
  const shoppingGroups = groups.map(group => ({
    name: groupNames[group] ?? group,
    items: [...shopping].filter(([key]) => menu.catalog[key].group === group)
      .sort(([a], [b]) => menu.catalog[a].name.localeCompare(menu.catalog[b].name, 'es'))
      .map(([key, amount]) => ({ name: ingredientName(key), amount: shoppingAmount(key, amount) })),
  }));
  return { weight, target, week, shoppingGroups, isDemo: menu.isDemo };
}

export type Plan = ReturnType<typeof makePlan>;

const ingredientNames: Record<string, string> = {
  bollo: 'Bollo de maíz', pollo: 'Pechuga de pollo sin piel ni hueso',
  pescado: 'Filete de tilapia', sardina: 'Sardinas escurridas', name: 'Ñame pelado',
};

export function ingredientName(key: string) {
  return ingredientNames[key] ?? menu.catalog[key].name;
}

function shoppingAmount(key: string, amount: number) {
  if (['pollo', 'res', 'pescado', 'arroz', 'lentejas', 'frijoles', 'guandu', 'name', 'yuca'].includes(key)) {
    return 'aprox. ' + format(amount / 453.592) + ' lb';
  }
  if (key === 'atun' || key === 'sardina') return format(amount / (key === 'atun' ? 120 : 106)) + ' lata(s) chicas';
  if (key === 'huevo') return format(amount) + ' huevo(s)';
  if (key === 'bollo') return format(amount) + ' bollo(s)';
  if (key === 'pan') return format(amount) + ' rebanada(s)';
  if (['sal', 'oregano', 'canela'].includes(key)) return 'tener en casa';
  return format(Math.round(amount)) + ' ' + menu.catalog[key].unit;
}

export function summaryLine(day: Plan['week'][number], plan: Plan) {
  const status = day.missing ? ' · Faltan aprox. ' + format(day.missing) + ' g' : ' · Alcanza la referencia';
  return format(day.total) + ' g de proteína estimada de ' + format(plan.target) + ' g' + status;
}
