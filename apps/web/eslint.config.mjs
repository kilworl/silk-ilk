import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const layerRule = (files, forbidden) => ({
  files,
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: forbidden.map((layer) => ({
          group: [`@/${layer}/*`],
          message: `Esta capa no puede depender de ${layer}.`,
        })),
      },
    ],
  },
});

const config = [
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts'] },
  ...nextVitals,
  ...nextTs,
  // Regla de dependencias de Clean Architecture: las capas internas no conocen a las externas.
  layerRule(['src/domain/**'], ['application', 'infrastructure', 'presentation', 'app']),
  layerRule(['src/application/**'], ['infrastructure', 'presentation', 'app']),
];

export default config;
