// Recipe measurements remain numeric internally. These rules convert the weekly
// totals to suggestions that can be used at the supermarket without a scale.
const fractions = ['', '¼', '½', '¾'];

function roundUp(amount: number, unit: number) {
  return Math.max(1, Math.ceil((amount - 0.2) / unit));
}

function quarters(amount: number, unit: number, singular: string, plural: string) {
  const count = roundUp(amount, unit / 4);
  const whole = Math.floor(count / 4);
  const fraction = fractions[count % 4];
  if (whole === 0) return fraction + ' de ' + singular;
  return (fraction ? whole + ' ' + fraction : String(whole)) + ' ' + (count === 4 ? singular : plural);
}

const byPound = new Set(['pollo', 'res', 'cerdo', 'pescado', 'camaron', 'arroz', 'lentejas', 'harina', 'yuca', 'name', 'queso', 'zapallo']);

const byPiece: Record<string, [size: number, singular: string, plural: string]> = {
  cebolla: [60, 'cebolla chica', 'cebollas chicas'],
  tomate: [120, 'tomate mediano', 'tomates medianos'],
  aji: [30, 'ají dulce grande', 'ajíes dulces grandes'],
  pepino: [200, 'pepino mediano', 'pepinos medianos'],
  zanahoria: [60, 'zanahoria mediana', 'zanahorias medianas'],
  papa: [150, 'papa mediana', 'papas medianas'],
  platanoV: [180, 'plátano verde mediano', 'plátanos verdes medianos'],
  platanoM: [180, 'plátano maduro mediano', 'plátanos maduros medianos'],
  aguacate: [140, 'aguacate mediano', 'aguacates medianos'],
  guineo: [120, 'guineo mediano', 'guineos medianos'],
  huevo: [1, 'huevo grande', 'huevos grandes'],
  pan: [1, 'rebanada de pan integral', 'rebanadas de pan integral'],
  bollo: [1, 'bollo chico de maíz', 'bollos chicos de maíz'],
  tortillaWrap: [1, 'tortilla grande para wrap', 'tortillas grandes para wrap'],
  atun: [120, 'lata chica de atún en agua', 'latas chicas de atún en agua'],
  sardina: [106, 'lata chica de sardinas', 'latas chicas de sardinas'],
  ajo: [3, 'diente de ajo', 'dientes de ajo'],
  culantro: [1, 'hoja mediana de culantro', 'hojas medianas de culantro'],
};

const byCup: Record<string, [size: number, note?: string]> = {
  avena: [80], yogur: [245], mani: [144],
  frijoles: [177], garbanzos: [164], guandu: [168],
  repollo: [70, 'repollo en tiras'], maiz: [145],
  papaya: [145, 'papaya picada'], pina: [165, 'piña picada'], melon: [160, 'melón picado'],
};

export function shoppingLine(key: string, amount: number, name: string) {
  if (byPound.has(key)) return quarters(amount, 453.6, 'libra', 'libras') + ' de ' + name;
  if (byPiece[key]) {
    const [size, single, plural] = byPiece[key];
    const count = roundUp(amount, size);
    return count + ' ' + (count === 1 ? single : plural);
  }
  if (byCup[key]) {
    const [size, note] = byCup[key];
    return quarters(amount, size, 'taza', 'tazas') + ' de ' + (note ?? name);
  }
  if (key === 'leche' || key === 'aceite') {
    const milliliters = amount <= 250 && key === 'aceite' ? 250 : amount <= 500 ? 500 : 1000;
    const count = roundUp(amount, milliliters);
    const size = milliliters === 1000 ? '1 litro' : milliliters + ' ml';
    return count + (count === 1 ? ' botella de ' : ' botellas de ') + name + ' de ' + size
      + (key === 'aceite' ? ' si hace falta' : '');
  }
  if (key === 'limon') {
    if (amount >= 120) return quarters(amount, 240, 'taza', 'tazas') + ' de jugo de limón';
    const tablespoons = roundUp(amount, 15);
    return tablespoons + (tablespoons === 1 ? ' cucharada' : ' cucharadas') + ' de jugo de limón';
  }
  if (['sal', 'oregano', 'canela'].includes(key)) return 'Un poco de ' + name + ' de la despensa';
  throw new Error('Falta una medida de compra para: ' + key);
}
