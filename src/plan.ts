import rawMenu from '@menu';
import { shoppingLine } from './shopping';

type Ingredient = { ingredient: string; measure: string; referenceQuantity: number };
type Addition = { recipeId: string; name: string; ingredient: Ingredient & { proteinG: number }; instruction: string };
type Recipe = { name: string; time: string; ingredients: Ingredient[]; steps: string[]; tip?: string };
type CatalogEntry = { name: string; unit: string; group: string };
type Menu = {
  isDemo: boolean;
  days: {
    day: number; block?: number; cost: string; base: number; ids: string[];
    examples: { addedG: number; additions: Addition[] }[];
  }[];
  recipes: Record<string, Recipe>;
  catalog: Record<string, CatalogEntry>;
};

export const menu: Menu = rawMenu;
export const isMonthly = menu.days.length === 30;
export const product = isMonthly ? 'Come bien todo el mes' : 'Come bien toda la semana';
const meals = ['Desayuno', 'Almuerzo', 'Cena'];
const groups = ['Proteínas y lácteos', 'Cereales y menestras', 'Vegetales frutas y tubérculos', 'Despensa'];
const groupNames: Record<string, string> = { 'Vegetales frutas y tubérculos': 'Frutas, vegetales y raíces' };
const round = (value: number) => Math.round(value * 10) / 10;
const numberFormat = new Intl.NumberFormat('es-PA', { maximumFractionDigits: 2 });
export const format = (value: number) => numberFormat.format(value);

export function makePlan(weight: number) {
  const target = weight * 1.5;
  const shoppingByBlock = new Map<number, Map<string, number>>();
  const days = menu.days.map(day => {
    const block = day.block ?? 1;
    const shopping = shoppingByBlock.get(block) ?? new Map<string, number>();
    shoppingByBlock.set(block, shopping);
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
      return { ...recipe, id, meal: meals[index], extras };
    });
    return { number: day.day, block, cost: day.cost, total, missing: Math.max(0, Math.ceil((target - total - 1e-9) * 10) / 10), recipes };
  });
  const blocks = [...shoppingByBlock].map(([number, shopping]) => {
    const blockDays = days.filter(day => day.block === number);
    const label = !isMonthly ? (menu.isDemo ? 'Días de muestra' : 'Semana de prueba')
      : number === 5 ? 'Días 29 y 30' : 'Semana ' + number;
    const shoppingGroups = groups.map(group => ({
    name: groupNames[group] ?? group,
    items: [...shopping].filter(([key]) => menu.catalog[key].group === group)
      .sort(([a], [b]) => menu.catalog[a].name.localeCompare(menu.catalog[b].name, 'es'))
      .map(([key, amount]) => shoppingLine(key, amount, ingredientName(key).toLocaleLowerCase('es'))),
    }));
    return { number, label, days: blockDays, shoppingGroups };
  });
  return { weight, target, blocks, isDemo: menu.isDemo, isMonthly };
}

export type Plan = ReturnType<typeof makePlan>;

const ingredientNames: Record<string, string> = {
  bollo: 'Bollo de maíz', pollo: 'Pechuga de pollo sin piel ni hueso',
  pescado: 'Filete de tilapia', sardina: 'Sardinas escurridas', name: 'Ñame pelado',
  yogur: 'Yogur natural pasteurizado sin azúcar',
};

export function ingredientName(key: string) {
  return ingredientNames[key] ?? menu.catalog[key].name;
}

const completeMeasures = new Set([
  'harina', 'huevo', 'tomate', 'cebolla', 'guineo', 'bollo', 'tortillaWrap',
  'frijoles', 'aguacate', 'aji', 'pepino', 'lentejas', 'zanahoria', 'papa', 'garbanzos',
]);
const cuts: Record<string, string> = {
  queso: 'desmenuzado', papaya: 'picada', pina: 'picada', melon: 'picado',
  repollo: 'en tiras', yuca: 'en cubos', name: 'en cubos', zapallo: 'en cubos',
};

export function recipeIngredientLine(item: Ingredient): string {
  const key = item.ingredient;
  const measure = item.measure;
  const name = ingredientName(key).toLocaleLowerCase('es');
  if (completeMeasures.has(key)) return measure;
  if (key === 'platanoM' || key === 'platanoV') {
    return measure.replace('plátano mediano', key === 'platanoM' ? 'plátano maduro mediano' : 'plátano verde mediano');
  }
  if (key === 'atun' || key === 'sardina') {
    const canned = key === 'atun' ? 'atún en agua' : 'sardinas';
    return measure.replace('lata chica escurrida', 'lata chica de ' + canned + ', escurrida');
  }
  if (key === 'ajo') return measure.replace(/dientes?$/, measure === '1 diente' ? 'diente de ajo' : 'dientes de ajo');
  if (key === 'culantro') return measure + ' de culantro';
  if (measure.includes(' de libra')) return measure.replace(' de libra', ' de libra de ' + name);
  const quantity = measure.replace(/ (desmenuzada|picada|en tiras|en cubos)$/, '')
    .replace(/^(1 [¼½¾]) taza$/, '$1 tazas')
    .replace(/^([¼½¾]) taza\b/, '$1 de taza');
  return quantity + ' de ' + name + (cuts[key] ? ' ' + cuts[key] : '');
}

export function summaryLine(day: Plan['blocks'][number]['days'][number], plan: Plan) {
  const estimate = format(day.total) + ' g de proteína estimada';
  const target = format(plan.target) + ' g';
  return day.missing
    ? 'Con ' + estimate + ' faltan unos ' + format(day.missing) + ' g para llegar a ' + target
    : 'Con ' + estimate + ' alcanzas la referencia de ' + target;
}
