# Cómo contribuir

## Ramas y commits

- `main` siempre desplegable. Trabajo en ramas cortas: `feat/...`, `fix/...`, `chore/...`.
- Mensajes en formato [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/):

  ```
  <tipo>(<alcance>): <descripción en imperativo>
  ```

  Tipos: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `perf`.
  Alcances: `api`, `web`, `mobile`, `docs`, `ci`.

  Ejemplos: `feat(mobile): sincroniza la cola al recuperar señal`, `fix(api): valida responsable inactivo`.

## Antes de abrir un PR

```bash
npm run lint && npm test && npm run build      # API + web
npm run format:check
cd apps/mobile && dart format -l 110 lib test && flutter analyze && flutter test
```

## Reglas de arquitectura

- El **dominio** no depende de frameworks (Fastify, Drizzle, Next.js, Flutter, Dio, Hive).
  ESLint lo hace cumplir en la API y en la web.
- Los **casos de uso** reciben sus dependencias por constructor (interfaces/puertos).
- Los adaptadores (HTTP, base de datos, almacenamiento local) viven en `infrastructure/` o `data/`.
- Toda regla de negocio nueva entra con su prueba unitaria.
- Nunca subir secretos: usa `.env` local (ignorado) y documenta la variable en `.env.example`.
