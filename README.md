# Bazán A la Mesa

Menú de siete días para una persona, con ajuste orientativo de proteína según el peso, lista del súper y descarga en PDF.

## Uso local

Con Node.js 22.12 o posterior, ejecuta `npm ci` para instalar las dependencias. `npm run dev` abre el piloto privado y `npm run dev:demo` abre la muestra pública. `npm run check` verifica los tipos de TypeScript.

## GitHub Pages

`npm run build` produce en `dist/` la demo con los días 2 y 5. El contenido publicado sale de `src/data/demo.json`. `npm run build:pilot` deja el menú de siete días en `dist-pilot/`, para uso interno.

Si GitHub Pages está habilitado en este repositorio, el flujo de Actions publica el contenido de `dist/` desde `main`. En una cuenta que use un repositorio público para Pages, copia únicamente el resultado de `dist/` al repositorio de la demo.

## Etapa de venta

El recorrido comercial se desplegará en Cloudflare Workers, con cuentas de Supabase Auth y compras en PostgreSQL. La verificación de acceso al menú completo y al PDF se hará en el servidor. El piloto de venta prevé Yappy y transferencia con revisión manual.
