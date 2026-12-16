import {
  PDFDocument, PDFHexString, PDFName, PDFStream, StandardFonts, rgb, type PDFPage,
} from 'pdf-lib';
import { format, ingredientName, product, type Plan } from './plan';

// Standard PDF fonts handle Spanish. Spell out fractions outside their character set.
function pdfText(value: string) {
  const fractions: Record<string, string> = { '⅛':'1/8', '⅜':'3/8', '⅝':'5/8', '⅞':'7/8' };
  return value.replace(/[⅛⅜⅝⅞]/g, fraction => fractions[fraction]).replace(/[–—]/g, '-');
}

export async function createPdf(plan: Plan, brandLogo: ArrayBuffer) {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Bazán A la Mesa | ' + (plan.isDemo ? 'Muestra | ' : '') + product + ' | ' + plan.weight + ' kg');
  pdf.setAuthor('Bazán A la Mesa');
  pdf.setLanguage('es-PA');
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const coverFont = await pdf.embedFont(StandardFonts.HelveticaBoldOblique);
  const blue = rgb(18 / 255, 58 / 255, 150 / 255);
  const cream = rgb(1, 244 / 255, 223 / 255);
  const orange = rgb(1, 118 / 255, 43 / 255);
  const ink = rgb(31 / 255, 46 / 255, 72 / 255);
  const muted = rgb(70 / 255, 85 / 255, 112 / 255);

  const logo = await pdf.embedPng(brandLogo);
  await logo.embed();
  // Apply the current cobalto palette inside the PDF using the source logo's alpha mask.
  const logoMask = pdf.context.lookup(logo.ref, PDFStream).dict.get(PDFName.of('SMask'));
  if (!logoMask) throw new Error('El logo debe tener fondo transparente.');
  const solidColor = new Uint8Array(Math.ceil(logo.width / 8) * logo.height);
  const tintedLogo = pdf.context.flateStream(solidColor, {
    Type: 'XObject', Subtype: 'Image', Width: logo.width, Height: logo.height,
    BitsPerComponent: 1, ColorSpace: ['Indexed', 'DeviceRGB', 0, PDFHexString.of('123A96')],
    SMask: logoMask,
  });
  pdf.context.assign(logo.ref, tintedLogo);

  let page = pdf.addPage([612, 792]);
  const left = 50;
  const right = 562;
  const bottom = 67;
  const gutter = 26;
  const columnWidth = (right - left - gutter) / 2;
  const bodySize = 15;
  const leading = 21;
  let y = 703;
  const logoScale = (width: number) => logo.scale(width / logo.width);
  const destinations = new Map<string, PDFPage>();
  const links: { source: PDFPage; target: string; top: number; bottom: number }[] = [];

  function centered(text: string, baseline: number, size: number, font: typeof bold, color: typeof blue) {
    page.drawText(text, { x: (612 - font.widthOfTextAtSize(text, size)) / 2, y: baseline, size, font, color });
  }

  function cover() {
    page.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: cream });
    const largeLogo = logoScale(194);
    page.drawImage(logo, { x: (612 - largeLogo.width) / 2, y: 499, ...largeLogo });
    page.drawRectangle({ x: 283, y: 503, width: 46, height: 4, color: orange });
    centered('COME BIEN', 431, 46, coverFont, blue);
    centered(plan.isMonthly ? 'TODO EL MES' : 'TODA LA SEMANA', 373, 46, coverFont, blue);
    const period = plan.isMonthly ? '30 días de comida casera para una persona'
      : plan.isDemo ? 'Muestra de 2 días para una persona' : '7 días de comida casera para una persona';
    centered(period, 304, 17, regular, blue);
    centered('Menú, recetas y lista del súper', 277, 15, regular, blue);

    page.drawRectangle({ x: 0, y: 0, width: 612, height: 154, color: blue });
    page.drawRectangle({ x: 304, y: 45, width: 3, height: 57, color: orange });
    page.drawText('MENÚ AJUSTADO PARA', { x: 50, y: 92, font: bold, size: 12, color: cream });
    page.drawText(format(plan.weight) + ' kg', { x: 50, y: 55, font: bold, size: 26, color: cream });
    page.drawText('REFERENCIA DIARIA DE PROTEÍNA', { x: 333, y: 92, font: bold, size: 12, color: cream });
    page.drawText(format(plan.target) + ' g', { x: 333, y: 55, font: bold, size: 26, color: cream });
  }

  function start(label: string) {
    page = pdf.addPage([612, 792]);
    page.drawRectangle({ x: 0, y: 733, width: 612, height: 59, color: cream });
    page.drawImage(logo, { x: 39, y: 734, ...logoScale(55) });
    page.drawRectangle({ x: 50, y: 732, width: 512, height: 1, color: blue });
    page.drawRectangle({ x: 50, y: 732, width: 32, height: 2, color: orange });
    page.drawRectangle({ x: 50, y: 47, width: 512, height: 1, color: cream });
    const pageNumber = String(pdf.getPageCount());
    page.drawText(pageNumber, { x: 562 - bold.widthOfTextAtSize(pageNumber, 10), y: 29, size: 10, font: bold, color: blue });
    y = 703;
    text(label, { size: 12, font: bold, color: blue, advance: 28 });
  }

  function wrap(value: string, width: number, size: number, font = regular) {
    const rows: string[] = [];
    let row = '';
    for (const word of pdfText(value).split(/\s+/)) {
      const candidate = row ? row + ' ' + word : word;
      if (row && font.widthOfTextAtSize(candidate, size) > width) {
        rows.push(row);
        row = word;
      } else row = candidate;
    }
    if (row) rows.push(row);
    return rows;
  }

  function drawLines(rows: string[], x: number, baseline: number, size: number, advance: number, font = regular, color = ink) {
    rows.forEach((row, index) => page.drawText(row, { x, y: baseline - index * advance, size, font, color }));
  }

  function text(value: string, { size = bodySize, font = regular, color = ink, advance = leading } = {}) {
    const rows = wrap(value, right - left, size, font);
    drawLines(rows, left, y, size, advance, font, color);
    y -= rows.length * advance;
  }

  function linkedText(value: string, target: string, font = regular) {
    const top = y + 13;
    text(value, { font, color: blue });
    links.push({ source: page, target, top, bottom: y + leading - 4 });
  }

  function heading(title: string) {
    text(title, { size: 30, font: bold, color: blue, advance: 36 });
  }

  function section(title: string) {
    text(title, { size: 19, font: bold, color: blue, advance: 31 });
  }

  function paleDivider() {
    page.drawRectangle({ x: left, y: y + 7, width: right - left, height: 1, color: cream });
    y -= 21;
  }

  type ListedItem = { name: string; amount: string };
  const shortIngredients: Record<string, string> = {
    tortillaWrap: 'Tortilla de harina',
    pollo: 'Pechuga sin piel ni hueso',
  };

  // Read each row from left to right. Keep the ingredient and its quantity together.
  function items(entries: ListedItem[], onPage: () => void) {
    const size = 14.5;
    const lineHeight = 18;
    const itemWidth = columnWidth - 15;
    for (let index = 0; index < entries.length; index += 2) {
      const row = entries.slice(index, index + 2).map(item => {
        const name = wrap(item.name, itemWidth, size, bold);
        const amount = wrap(item.amount, itemWidth, size);
        const nameWidth = bold.widthOfTextAtSize(name[0], size);
        const fitsInline = name.length === 1 && amount.length === 1
          && nameWidth + 11 + regular.widthOfTextAtSize(amount[0], size) <= itemWidth;
        return { name, amount, nameWidth, fitsInline };
      });
      const height = Math.max(...row.map(item => item.fitsInline ? 1 : item.name.length + item.amount.length)) * lineHeight + 9;
      if (y - height < bottom) onPage();
      row.forEach((item, i) => {
        const x = left + i * (columnWidth + gutter);
        page.drawRectangle({ x, y: y + 4, width: 7, height: 2, color: orange });
        drawLines(item.name, x + 15, y, size, lineHeight, bold, ink);
        const amountX = item.fitsInline ? x + 26 + item.nameWidth : x + 15;
        const amountY = item.fitsInline ? y : y - item.name.length * lineHeight;
        drawLines(item.amount, amountX, amountY, size, lineHeight, regular, muted);
      });
      y -= height;
    }
  }

  cover();
  if (plan.isMonthly) {
    start('GUÍA MENSUAL · 1 PERSONA');
    heading('Cómo usar tu menú');
    text('Abre una semana para ver sus comidas y la lista del súper. En el menú, toca el nombre de un plato para ir a su receta.');
    y -= 18;
    text('Usa una taza de 240 ml, una cucharada de 15 ml y una cucharadita de 5 ml. Consulta las cantidades de cada receta cuando vayas a cocinar.');
    y -= 18;
    text('La proteína es estimada. El cálculo usa 1,5 g por kilo como referencia y muestra cuánto falta si las porciones de prueba quedan cortas.');
    y -= 25;
    for (const block of plan.blocks) {
      const first = block.days[0].number;
      const last = block.days[block.days.length - 1].number;
      linkedText(block.label, 'menu-' + block.number, bold);
      linkedText('Lista del súper · días ' + first + ' a ' + last, 'shopping-' + block.number);
      y -= 13;
    }
    linkedText('Preparar los añadidos de proteína', 'extras');
    linkedText('Fichas de recetas', 'recipes');
  }

  const recipeIndex = new Map<string, {day: number; recipe: Plan['blocks'][number]['days'][number]['recipes'][number]}>();
  const extraIndex = new Map<string, string>();
  for (const block of plan.blocks) {
    const menuTitle = plan.isMonthly ? block.label : plan.isDemo ? 'Tu menú de muestra' : 'Tu menú de la semana';
    function menuPage(continued = false) {
      start(continued ? 'MENÚ · CONTINUACIÓN' : 'MENÚ · 1 PERSONA');
      heading(menuTitle);
    }
    menuPage();
    destinations.set('menu-' + block.number, page);
    page.drawRectangle({ x: left, y: y - 12, width: right - left, height: 34, color: cream });
    page.drawRectangle({ x: left, y: y - 12, width: 3, height: 34, color: orange });
    page.drawText('Referencia diaria de proteína · ' + format(plan.target) + ' g', { x: left + 14, y, size: 15, font: bold, color: blue });
    y -= 50;
    for (const day of block.days) {
      const meals = day.recipes.map(recipe => ({
        recipe,
        name: recipe.meal + ' · ' + recipe.name,
        extra: plan.isMonthly && recipe.extras.length
          ? 'Añade ' + recipe.extras.map(item => item.name).join(' y ') : '',
      }));
      const height = 71 + meals.reduce((sum, meal) => sum
        + wrap(meal.name, right - left, bodySize).length * leading
        + (meal.extra ? wrap(meal.extra, right - left, 13).length * 18 : 0), 0);
      if (y - height < bottom) menuPage(true);
      text('Día ' + day.number + (plan.isMonthly ? ' · ' + day.cost : ''), { size: 20, font: bold, color: blue, advance: 26 });
      text(format(day.total) + ' g estimados' + (day.missing ? ' · Faltan aprox. ' + format(day.missing) + ' g' : ''), { color: muted, advance: 24 });
      for (const {recipe, name, extra} of meals) {
        if (plan.isMonthly) linkedText(name, recipe.id);
        else text(name);
        if (extra) text(extra, { size: 13, color: muted, advance: 18 });
        if (!recipeIndex.has(recipe.id)) recipeIndex.set(recipe.id, {day: day.number, recipe});
        for (const addition of recipe.extras) extraIndex.set(addition.ingredient.ingredient, addition.instruction);
      }
      paleDivider();
    }

    function shoppingPage(continued = false) {
      start(continued ? 'LISTA DE COMPRAS · CONTINUACIÓN' : 'LISTA DE COMPRAS');
      heading(plan.isMonthly ? 'Mi súper · ' + block.label : plan.isDemo ? 'Mi súper de la muestra' : 'Mi súper de la semana');
    }
    shoppingPage();
    destinations.set('shopping-' + block.number, page);
    text('Compra sugerida. Revisa lo que tienes en casa y usa las porciones de cada receta al cocinar.');
    y -= 22;
    for (const group of block.shoppingGroups) {
      if (!group.items.length) continue;
      if (y < bottom + 112) shoppingPage(true);
      section(group.name);
      items(group.items, () => { shoppingPage(true); section(group.name); });
      y -= 22;
    }
  }

  if (plan.isMonthly) {
    start('AJUSTES DE PORCIONES');
    heading('Cómo preparar los añadidos');
    destinations.set('extras', page);
    text('En cada comida del menú aparece la cantidad que corresponde al peso elegido.');
    y -= 23;
    if (!extraIndex.size) text('Este menú no necesita añadidos con el peso elegido.');
    for (const [key, instruction] of extraIndex) {
      section(ingredientName(key));
      text(instruction);
      y -= 20;
    }
  }

  const recipeEntries = [...recipeIndex.values()];
  if (plan.isMonthly) {
    const order = 'DAC';
    recipeEntries.sort((a, b) => order.indexOf(a.recipe.id[0]) - order.indexOf(b.recipe.id[0])
      || a.recipe.id.localeCompare(b.recipe.id));
  }
  for (const {day, recipe} of recipeEntries) {
      function recipePage(continued = false) {
        const label = (plan.isMonthly ? recipe.id : 'DÍA ' + day) + ' · ' + recipe.meal.toUpperCase();
        start(continued ? label + ' · CONTINUACIÓN' : label);
        heading(recipe.name);
      }

      function recipeItems(title: string, entries: ListedItem[]) {
        if (y < bottom + 112) recipePage(true);
        section(title);
        items(entries, () => { recipePage(true); section(title); });
        y -= 15;
      }

      recipePage();
      if (!destinations.has('recipes')) destinations.set('recipes', page);
      destinations.set(recipe.id, page);
      text(recipe.time + ' aprox. · 1 porción', { color: muted });
      y -= 17;
      recipeItems('Ingredientes', recipe.ingredients.map(item => ({
        name: shortIngredients[item.ingredient] ?? ingredientName(item.ingredient), amount: item.measure,
      })));
      const steps = recipe.steps.map(step => wrap(step, right - left - 34, bodySize));
      const totalStepsHeight = 31 + steps.reduce((sum, rows) => sum + rows.length * leading + 11, 0);
      if (y - totalStepsHeight < bottom) recipePage(true);
      section('Preparación');
      steps.forEach((rows, index) => {
        const height = rows.length * leading + 11;
        if (y - height < bottom) { recipePage(true); section('Preparación'); }
        page.drawRectangle({ x: left, y: y - 5, width: 23, height: 23, color: cream });
        const numeral = String(index + 1);
        page.drawText(numeral, { x: left + (23 - bold.widthOfTextAtSize(numeral, 12)) / 2, y: y + 1, size: 12, font: bold, color: blue });
        drawLines(rows, left + 34, y, bodySize, leading);
        y -= height;
      });
      if (recipe.tip) {
        const height = 40 + wrap(recipe.tip, right - left, bodySize).length * leading;
        if (y - height < bottom) recipePage(true);
        section('Consejo');
        text(recipe.tip);
      }
      if (plan.isMonthly || !recipe.extras.length) continue;
      y -= 8;
      for (const [index, item] of recipe.extras.entries()) {
        const rows = wrap(item.name, right - left, bodySize, bold).length + wrap(item.instruction, right - left, bodySize).length;
        const continued = y - rows * leading - 40 < bottom;
        if (continued) recipePage(true);
        if (index === 0 || continued) section('Si ajustaste tu menú');
        text(item.name, { font: bold });
        text(item.instruction);
        y -= 12;
      }
  }
  for (const link of links) {
    const target = destinations.get(link.target);
    if (!target) throw new Error('Falta una página enlazada del menú.');
    link.source.node.addAnnot(pdf.context.register(pdf.context.obj({
      Type: 'Annot', Subtype: 'Link', Rect: [left, link.bottom, right, link.top],
      Border: [0, 0, 0], Dest: [target.ref, PDFName.of('Fit')],
    })));
  }
  return pdf.save();
}
