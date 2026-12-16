import {
  PDFDocument, PDFHexString, PDFName, PDFStream, StandardFonts, rgb,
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
  const muted = rgb(.22, .29, .44);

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
  let y = 708;
  const logoScale = (width: number) => logo.scale(width / logo.width);

  function centered(text: string, baseline: number, size: number, font: typeof bold, color: typeof blue) {
    page.drawText(text, { x: (612 - font.widthOfTextAtSize(text, size)) / 2, y: baseline, size, font, color });
  }

  function cover() {
    page.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: cream });
    const largeLogo = logoScale(194);
    page.drawImage(logo, { x: (612 - largeLogo.width) / 2, y: 499, ...largeLogo });
    page.drawRectangle({ x: 283, y: 503, width: 46, height: 4, color: orange });
    centered('COME BIEN', 431, 46, coverFont, blue);
    centered('TODA LA SEMANA', 373, 46, coverFont, blue);
    centered(plan.isDemo ? 'Muestra de 2 días para una persona' : '7 días de comida casera para una persona', 304, 17, regular, blue);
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
    y = 708;
    line(label, { size: 12, font: bold, color: muted });
    y -= 7;
  }

  function line(value: string, { size = 13, font = regular, color = blue } = {}) {
    const words = pdfText(value).split(/\s+/);
    let row = '';
    for (const word of words) {
      const candidate = row ? row + ' ' + word : word;
      if (row && font.widthOfTextAtSize(candidate, size) > 512) {
        draw(row);
        row = word;
      } else row = candidate;
    }
    if (row) draw(row);

    function draw(text: string) {
      if (y < 56) throw new Error('Página demasiado larga para el diseño: ' + text);
      page.drawText(text, { x: 50, y, size, font, color });
      y -= size + 6;
    }
  }

  function section(title: string) {
    y -= 11;
    line(title, { size: 15, font: bold });
  }

  cover();
  start(plan.isDemo ? 'MENÚ DE MUESTRA · 1 PERSONA' : 'MENÚ SEMANAL · 1 PERSONA');
  line(plan.isDemo ? 'Tu menú de muestra' : 'Tu menú de la semana', { size: 31, font: bold });
  page.drawRectangle({ x: 50, y: y - 17, width: 512, height: 31, color: cream });
  page.drawRectangle({ x: 50, y: y - 17, width: 3, height: 31, color: orange });
  y -= 5;
  page.drawText(format(plan.weight) + ' kg  |  Referencia diaria de ' + format(plan.target) + ' g', { x: 62, y, size: 15, font: bold, color: blue });
  y -= 21;
  y -= 13;
  line('Tu menú incluye las porciones ajustadas. La proteína es estimada.');
  for (const day of plan.week) {
    y -= 12;
    line('Día ' + day.number + ' · ' + format(day.total) + ' g estimados' + (day.missing ? ' · Faltan aprox. ' + format(day.missing) + ' g' : ''), { font: bold });
    line(day.recipes.map(recipe => recipe.name).join(' · '), { size: 12, color: muted });
  }

  start('LISTA DE COMPRAS');
  line(plan.isDemo ? 'Mi súper de la muestra' : 'Mi súper de la semana', { size: 28, font: bold });
  line('Cantidades para usar en las recetas, con tus añadidos incluidos.');
  line('Ajusta la compra a lo que ya tienes y a los tamaños de los paquetes.');
  for (const group of plan.shoppingGroups) {
    if (y < 100) start('LISTA DE COMPRAS · CONTINUACIÓN');
    section(group.name);
    for (const item of group.items) {
      if (y < 76) {
        start('LISTA DE COMPRAS · CONTINUACIÓN');
        section(group.name);
      }
      line(item.name + ' · ' + item.amount);
    }
  }

  for (const day of plan.week) {
    for (const recipe of day.recipes) {
      start('DÍA ' + day.number + ' · ' + recipe.meal.toUpperCase());
      line(recipe.name, { size: 27, font: bold });
      line(recipe.time + ' aprox. · 1 porción', { color: muted });
      section('Ingredientes');
      for (const item of recipe.ingredients) line(ingredientName(item.ingredient) + ' · ' + item.measure);
      for (const item of recipe.extras) line('Añade ' + item.name, { font: bold });
      section('Preparación');
      recipe.steps.forEach((step, index) => line((index + 1) + '. ' + step));
      if (recipe.extras.length) {
        section('Para tus añadidos');
        recipe.extras.forEach(item => line(item.instruction));
      }
    }
  }
  return pdf.save();
}
