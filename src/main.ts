import './style.css';
import { format, ingredientName, makePlan, menu, summaryLine } from './plan';

function node<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, value?: string, className?: string) {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  if (className) element.className = className;
  return element;
}

function list(tag: 'ol' | 'ul', values: string[]) {
  const element = node(tag);
  element.append(...values.map(value => node('li', value)));
  return element;
}

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error('Falta el elemento ' + id);
  return element as T;
}

const panels = [...menu.days.map(day => 'Día ' + day.day), 'Mi súper'];
const form = getElement<HTMLFormElement>('weight-form');
const weightField = getElement<HTMLInputElement>('weight');
const logo = getElement<HTMLImageElement>('brand-logo');
const targetLine = getElement('target');
const tabs = getElement('tabs');
const content = getElement('content');
const button = getElement<HTMLButtonElement>('download');
const notice = getElement('notice');
getElement('demo-label').hidden = !menu.isDemo;
let current = 0;
let plan = makePlan(70);
const tabButtons = panels.map((title, index) => {
  const tab = node('button', title, 'tab');
  tab.type = 'button';
  tab.addEventListener('click', () => { current = index; render(); });
  tabs.append(tab);
  return tab;
});

function render() {
  targetLine.textContent = 'Menú de ' + format(plan.weight) + ' kg · Referencia diaria ' + format(plan.target) + ' g';
  tabButtons.forEach((tab, index) => tab.setAttribute('aria-pressed', String(index === current)));
  const heading = node('h2', panels[current]);
  heading.id = 'view-heading';
  const intro = node('div', undefined, 'dayhead');
  intro.append(heading);
  content.replaceChildren(intro);
  if (current === plan.week.length) {
    const period = plan.isDemo ? 'los dos días de muestra' : 'la semana';
    intro.append(node('p', 'Cantidades para ' + period + '. Ajusta la compra según lo que tengas en casa y los tamaños de los paquetes.'));
    const grid = node('div', undefined, 'shopping');
    for (const group of plan.shoppingGroups) {
      const card = node('article', undefined, 'purchase');
      card.append(node('h3', group.name), list('ul', group.items.map(item => item.name + ' · ' + item.amount)));
      grid.append(card);
    }
    content.append(grid);
    return;
  }
  const day = plan.week[current];
  intro.append(node('p', summaryLine(day, plan)));
  const grid = node('div', undefined, 'meals');
  for (const recipe of day.recipes) {
    const card = node('article', undefined, 'meal');
    card.append(node('span', recipe.meal, 'meal-name'), node('h3', recipe.name), node('p', recipe.time + ' aprox. · 1 porción'));
    if (recipe.extras.length) {
      card.append(node('p', 'Añade ' + recipe.extras.map(item => item.name).join(' y '), 'add'));
    }
    const detail = node('details');
    const disclosure = node('summary', 'Ver receta');
    disclosure.setAttribute('aria-label', 'Ver receta de ' + recipe.name);
    detail.append(disclosure, node('h4', 'Ingredientes'),
      list('ul', recipe.ingredients.map(item => ingredientName(item.ingredient) + ' · ' + item.measure)),
      node('h4', 'Preparación'), list('ol', recipe.steps));
    if (recipe.extras.length) {
      detail.append(node('h4', 'Para tus añadidos'), ...recipe.extras.map(item => node('p', item.instruction)));
    }
    card.append(detail);
    grid.append(card);
  }
  content.append(grid);
}

function updateWeight() {
  const value = weightField.valueAsNumber;
  if (!weightField.reportValidity() || !Number.isFinite(value * 1.5)) return false;
  if (plan.weight !== value) {
    plan = makePlan(value);
    render();
  }
  return true;
}

form.addEventListener('submit', event => {
  event.preventDefault();
  notice.hidden = true;
  updateWeight();
});

button.addEventListener('click', async () => {
  if (!updateWeight()) return;
  const snapshot = plan;
  button.disabled = true;
  notice.hidden = false;
  notice.textContent = 'Preparando tu PDF…';
  try {
    const { createPdf } = await import('./pdf');
    const response = await fetch(logo.src);
    if (!response.ok) throw new Error('No se encontró el logo.');
    const bytes = await createPdf(snapshot, await response.arrayBuffer());
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
    const link = node('a');
    link.href = url;
    link.download = (snapshot.isDemo ? 'bazan-muestra-' : 'come-bien-') + snapshot.weight + '-kg.pdf';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    notice.textContent = 'PDF generado para ' + format(snapshot.weight) + ' kg.';
  } catch (error) {
    console.error(error);
    notice.textContent = 'No se pudo descargar el PDF. Intenta nuevamente.';
  } finally {
    button.disabled = false;
  }
});

render();
