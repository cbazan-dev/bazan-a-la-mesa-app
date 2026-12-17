import {
  PDFDocument, PDFHexString, PDFName, PDFStream, StandardFonts, rgb, type PDFPage,
} from 'pdf-lib';
import { format, ingredientName, product, recipeIngredientLine, type Plan } from './plan';

// Standard PDF fonts handle Spanish. Spell out fractions outside their character set.
function pdfText(value: string) {
  const fractions: Record<string, string> = { '⅛':'1/8', '⅜':'3/8', '⅝':'5/8', '⅞':'7/8' };
  return value.replace(/[⅛⅜⅝⅞]/g, fraction => fractions[fraction]).replace(/[–—]/g, '-');
}

const quantityPart = String.raw`(?:\d+(?:[.,]\d+)?(?: [⅛¼⅜½⅝¾⅞])?|[⅛¼⅜½⅝¾⅞])(?: (?:de )?(?:tazas?|cucharaditas?|cucharadas?|botellas?|latas?|libras?|pizcas?|rebanadas?|dientes?|hojas?))?`;
const leadingQuantity = new RegExp(`^${quantityPart}(?: \\+ ${quantityPart})*(?= |$)`);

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
  const paper = rgb(1, 252 / 255, 246 / 255);
  const rule = rgb(233 / 255, 220 / 255, 195 / 255);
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
  const sectionAdvance = 44;
  const pageTop = 690;
  const labelAdvance = 55;
  let y = pageTop;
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
    page.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: paper });
    page.drawImage(logo, { x: left - 12, y: 718, ...logoScale(60) });
    page.drawRectangle({ x: left, y: 718, width: right - left, height: 1, color: rule });
    page.drawRectangle({ x: left, y: 44, width: right - left, height: 1, color: rule });
    page.drawText('Bazán A la Mesa', { x: left, y: 28, size: 10, font: bold, color: blue });
    const pageNumber = String(pdf.getPageCount()).padStart(2, '0');
    page.drawText(pageNumber, { x: right - bold.widthOfTextAtSize(pageNumber, 10), y: 28, size: 10, font: bold, color: blue });
    y = pageTop;
    text(label, { size: 11.5, font: bold, color: blue, advance: labelAdvance });
  }

  function wrap(value: string, width: number, size: number, font = regular, firstInset = 0) {
    const rows: string[] = [];
    let row = '';
    for (const word of pdfText(value).split(/\s+/)) {
      const candidate = row ? row + ' ' + word : word;
      const rowWidth = rows.length ? width : width - firstInset;
      if ((row || (!rows.length && firstInset)) && font.widthOfTextAtSize(candidate, size) > rowWidth) {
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

  function heading(title: string, size = 36) {
    text(title, { size, font: bold, color: blue, advance: size + 7 });
  }

  function section(title: string) {
    page.drawRectangle({ x: left, y: y - 14, width: right - left, height: 33, color: cream });
    page.drawRectangle({ x: left, y: y - 14, width: 3, height: 33, color: orange });
    page.drawText(title, { x: left + 14, y: y - 3, size: 17, font: bold, color: blue });
    y -= sectionAdvance;
  }

  function paleDivider() {
    page.drawRectangle({ x: left, y: y + 7, width: right - left, height: 1, color: rule });
    y -= 21;
  }

  // Read each row from left to right. Keep the complete quantity-first text together.
  function items(entries: string[], onPage: () => void) {
    const size = 14.5;
    const lineHeight = 20;
    const itemWidth = columnWidth - 15;
    for (let index = 0; index < entries.length; index += 2) {
      const row = entries.slice(index, index + 2).map(item => {
        const quantity = item.match(leadingQuantity)?.[0] ?? '';
        const quantityLines = wrap(quantity, itemWidth, size, bold);
        const lastQuantityLine = quantityLines.at(-1);
        const inset = lastQuantityLine ? bold.widthOfTextAtSize(lastQuantityLine + ' ', size) : 0;
        const lines = wrap(item.slice(quantity.length).trimStart(), itemWidth, size, regular, inset);
        const extraLines = Math.max(0, quantityLines.length - 1);
        return { quantityLines, lines, inset, extraLines };
      });
      const height = Math.max(...row.map(item => item.extraLines + Math.max(1, item.lines.length))) * lineHeight + 11;
      if (y - height < bottom) onPage();
      row.forEach(({quantityLines, lines, inset, extraLines}, i) => {
        const x = left + i * (columnWidth + gutter);
        const labelBaseline = y - extraLines * lineHeight;
        page.drawRectangle({ x, y: y + 4, width: 7, height: 2, color: orange });
        drawLines(quantityLines, x + 15, y, size, lineHeight, bold, blue);
        if (lines[0]) page.drawText(lines[0], { x: x + 15 + inset, y: labelBaseline, size, font: regular, color: ink });
        drawLines(lines.slice(1), x + 15, labelBaseline - lineHeight, size, lineHeight);
      });
      y -= height;
    }
  }

  cover();
  if (plan.isMonthly) {
    start('GUÍA MENSUAL PARA UNA PERSONA');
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
      linkedText('Lista del súper para los días ' + first + ' a ' + last, 'shopping-' + block.number);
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
      start(continued ? 'CONTINUACIÓN DEL MENÚ' : 'MENÚ PARA UNA PERSONA');
      heading(menuTitle);
    }
    menuPage();
    destinations.set('menu-' + block.number, page);
    page.drawRectangle({ x: left, y: y - 12, width: right - left, height: 34, color: cream });
    page.drawRectangle({ x: left, y: y - 12, width: 3, height: 34, color: orange });
    const weightLabel = format(plan.weight) + ' kg';
    page.drawText(weightLabel, { x: left + 14, y, size: 17, font: bold, color: blue });
    page.drawText('Referencia diaria de proteína ' + format(plan.target) + ' g', {
      x: left + 34 + bold.widthOfTextAtSize(weightLabel, 17), y: y + 1, size: 14, font: regular, color: ink,
    });
    y -= 50;
    const mealX = left + 96;
    const mealLeading = 23;
    const additionLeading = 19;
    const additionGap = 4;
    const mealGap = 10;
    const dayTitleAdvance = 27;
    const estimateAdvance = 30;
    for (const day of block.days) {
      const meals = day.recipes.map(recipe => ({
        recipe,
        lines: wrap(recipe.name, right - mealX, bodySize),
        extra: plan.isMonthly && recipe.extras.length
          ? wrap('Añade ' + recipe.extras.map(item => item.name).join(' y '), right - mealX, 13) : [],
      }));
      const height = dayTitleAdvance + estimateAdvance + 21 + meals.reduce((sum, meal) => sum
        + meal.lines.length * mealLeading
        + (meal.extra.length ? additionGap + meal.extra.length * additionLeading : 0)
        + mealGap, 0);
      if (y - height < bottom) menuPage(true);
      const dayTitle = 'Día ' + day.number;
      if (plan.isMonthly) {
        const labelX = left + bold.widthOfTextAtSize(dayTitle, 20) + 16;
        page.drawRectangle({ x: labelX, y: y - 3, width: bold.widthOfTextAtSize(day.cost, 11.5) + 16, height: 20, color: cream });
        page.drawText(day.cost, { x: labelX + 8, y: y + 3, size: 11.5, font: bold, color: blue });
      }
      text(dayTitle, { size: 20, font: bold, color: blue, advance: dayTitleAdvance });
      text(format(day.total) + ' g estimados' + (day.missing ? ' (faltan aprox. ' + format(day.missing) + ' g)' : ''), { color: muted, advance: estimateAdvance });
      for (const {recipe, lines, extra} of meals) {
        const top = y + 13;
        page.drawText(recipe.meal, { x: left, y, size: 14, font: bold, color: blue });
        drawLines(lines, mealX, y, bodySize, mealLeading, regular, plan.isMonthly ? blue : ink);
        y -= lines.length * mealLeading;
        if (plan.isMonthly) links.push({ source: page, target: recipe.id, top, bottom: y + mealLeading - 4 });
        if (extra.length) {
          y -= additionGap;
          drawLines(extra, mealX, y, 13, additionLeading, regular, muted);
          y -= extra.length * additionLeading;
        }
        y -= mealGap;
        if (!recipeIndex.has(recipe.id)) recipeIndex.set(recipe.id, {day: day.number, recipe});
        for (const addition of recipe.extras) extraIndex.set(addition.ingredient.ingredient, addition.instruction);
      }
      paleDivider();
    }

    function shoppingPage(continued = false) {
      start(continued ? 'CONTINUACIÓN DE LA LISTA DE COMPRAS' : 'LISTA DE COMPRAS');
      const title = !plan.isMonthly ? (plan.isDemo ? 'Mi súper de la muestra' : 'Mi súper de la semana')
        : block.label.startsWith('Semana') ? 'Mi súper de la ' + block.label.toLowerCase()
        : 'Mi súper para los ' + block.label.toLowerCase();
      heading(title);
    }
    shoppingPage();
    destinations.set('shopping-' + block.number, page);
    text('Compra sugerida. Revisa lo que tienes en casa y usa las porciones de cada receta al cocinar.');
    y -= 22;
    for (const group of block.shoppingGroups) {
      if (!group.items.length) continue;
      if (y < bottom + 125) shoppingPage(true);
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
        const meal = recipe.meal.toUpperCase();
        const label = plan.isMonthly ? meal + ' ' + recipe.id : meal + ' DEL DÍA ' + day;
        start(continued ? 'CONTINUACIÓN DE LA RECETA ' + recipe.id : label);
        heading(recipe.name, 31);
      }

      function recipeItems(title: string, entries: string[]) {
        if (y < bottom + 125) recipePage(true);
        section(title);
        items(entries, () => { recipePage(true); section(title); });
        y -= 15;
      }

      recipePage();
      if (!destinations.has('recipes')) destinations.set('recipes', page);
      destinations.set(recipe.id, page);
      text(recipe.time + ' aprox. para 1 porción', { color: muted });
      y -= 17;
      recipeItems('Ingredientes', recipe.ingredients.map(recipeIngredientLine));
      const steps = recipe.steps.map(step => wrap(step, right - left - 34, bodySize));
      const stepGap = 14;
      const tipGap = 8;
      const totalStepsHeight = sectionAdvance + steps.reduce((sum, rows) => sum + rows.length * leading + stepGap, 0);
      const tipHeight = recipe.tip ? tipGap + sectionAdvance + wrap(recipe.tip, right - left, bodySize).length * leading : 0;
      const fullPageSpace = pageTop - labelAdvance - wrap(recipe.name, right - left, 31, bold).length * 38 - bottom;
      const preparationHeight = totalStepsHeight + tipHeight;
      if (y - Math.min(preparationHeight, fullPageSpace) < bottom) recipePage(true);
      section('Preparación');
      steps.forEach((rows, index) => {
        const height = rows.length * leading + stepGap;
        if (y - height < bottom) { recipePage(true); section('Preparación'); }
        page.drawRectangle({ x: left, y: y - 5, width: 23, height: 23, color: cream });
        const numeral = String(index + 1);
        page.drawText(numeral, { x: left + (23 - bold.widthOfTextAtSize(numeral, 12)) / 2, y: y + 1, size: 12, font: bold, color: blue });
        drawLines(rows, left + 34, y, bodySize, leading);
        y -= height;
      });
      if (recipe.tip) {
        if (y - tipHeight < bottom) recipePage(true);
        else y -= tipGap;
        section('Consejo');
        text(recipe.tip);
      }
      if (plan.isMonthly || !recipe.extras.length) continue;
      y -= 8;
      for (const [index, item] of recipe.extras.entries()) {
        const rows = wrap(item.name, right - left, bodySize, bold).length + wrap(item.instruction, right - left, bodySize).length;
        const continued = y - rows * leading - sectionAdvance < bottom;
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
