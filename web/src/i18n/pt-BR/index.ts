/**
 * Brazilian Portuguese catalog. The key is the English text used in the code.
 * Plural keys end in `_one` and `_other` and are chosen by the `count` option. Portuguese plural rules treat 0 as
 * singular, so texts that can show 0 also have a `_zero` key, which i18next uses when the count is 0.
 *
 * The catalog is split so that each screen has its own file, and none needs a line here:
 * - `<name>.ts` in this folder holds the texts of `src/pages/<name>/`, `src/components/features/<name>/` and `src/<name>/`;
 * - `<Piece>.pt-BR.ts` in the folder of a piece of the design system holds the texts of the piece and of its sample;
 * - `common.ts` holds the texts that two or more of them use.
 * The same text may be in two files, with the same translation.
 */
export const catalogFiles = import.meta.glob<Record<string, string>>(
  ['./*.ts', '!./index.ts', '../../components/design-system/*/*.pt-BR.ts'],
  { eager: true, import: 'texts' },
)

/** Every text of the site in Portuguese, from all the files of the catalog. */
export const ptBR: Record<string, string> = Object.assign({}, ...Object.values(catalogFiles))
