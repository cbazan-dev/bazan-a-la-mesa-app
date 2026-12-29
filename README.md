# Bazán A la Mesa

Menú de 30 días para una persona, con 90 desayunos, almuerzos y cenas organizados en cinco bloques, lista del súper por bloque y un PDF con enlaces a las 42 recetas. El peso ajusta la referencia estimada y las porciones de prueba.

## Uso local

Con Node.js 22.12 o posterior, ejecuta `npm ci` para instalar las dependencias. `npm run dev` abre el menú mensual y `npm run dev:demo` abre la muestra pública. `npm run check` verifica los tipos de TypeScript.

## GitHub Pages

`npm run build` produce en `dist/` la demo con los días 2 y 5. `npm run build:month` deja el menú mensual en `dist-month/`. `npm run build:review` genera una copia mensual en `dist-review/bazan-a-la-mesa-mensual.html` que se puede abrir directamente en el navegador.

El flujo de Actions verifica el menú mensual con `npm run build:month`. Si GitHub Pages está habilitado en este repositorio con GitHub Actions como origen y la variable `PUBLISH_GITHUB_PAGES` vale `true`, publica el contenido de `dist-month/` desde `main`. Así la publicación incluye los 30 días, las recetas, la lista del súper y el PDF del mes.

La web de la guía se publica en [cbazan-dev.github.io/bazan-a-la-mesa-app](https://cbazan-dev.github.io/bazan-a-la-mesa-app/). El código editable y la publicación se mantienen en este único repositorio, público por decisión del propietario.

## Datos del menú

El menú mensual conserva cuatro semanas de siete días y un cierre de dos días. Reutiliza las recetas entre semanas e incluye los dos wraps. Las cantidades caseras y la proteína son aproximadas. Para los ingredientes añadidos al mes se usaron las fichas de [garbanzos cocidos del USDA](https://www.ars.usda.gov/ARSUserFiles/80400525/Data/SR27/reports/sr27fg16.pdf) y de [camarón crudo](https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd/search/food/F007433) y [lomo magro crudo](https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd/search/food/F006899) de FSANZ.

Las recetas usan piezas con su tamaño, tazas, cucharadas, cucharaditas y libras según el ingrediente. La lista del súper redondea la compra por pieza, fracción de libra, taza o envase. En ambas listas va primero la cantidad, como en «2 cebollas chicas». Los gramos visibles corresponden a la proteína estimada.

## Etapa de venta

El recorrido comercial se desplegará en Cloudflare Workers, con cuentas de Supabase Auth y compras en PostgreSQL. La verificación de acceso al menú completo y al PDF se hará en el servidor. El piloto de venta prevé Yappy y transferencia con revisión manual.
