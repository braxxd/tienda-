/**
 * Une clases condicionales sin dependencias extra.
 */
export const cn = (
  ...classes: Array<string | false | undefined | null>
): string => classes.filter(Boolean).join(' ')
