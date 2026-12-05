export interface CrankOption {
  lengthMm: number;
  label: string;
}

export const CRANK_LENGTHS_MM: readonly number[] = [
  150,
  155,
  160,
  165,
  167.5,
  170,
  172.5,
  175,
  177.5,
  180,
  185,
  190,
  195,
  200,
] as const;

export const DEFAULT_CRANK_LENGTH_MM = 172.5;

export function formatCrankLabel(lengthMm: number): string {
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: Number.isInteger(lengthMm) ? 0 : 1,
    maximumFractionDigits: 1,
    useGrouping: false,
  }).format(lengthMm);
  return `${formatted} mm`;
}

export const CRANK_OPTIONS: CrankOption[] = CRANK_LENGTHS_MM.map((lengthMm) => ({
  lengthMm,
  label: formatCrankLabel(lengthMm),
}));
