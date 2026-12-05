import tyresJson from '../data/tyres.json';

export type TyreCategory =
  | 'Estrada'
  | 'Gravel'
  | 'Mountain Bike — MTB'
  | 'Urbana e passeio';

export type TyreMeasurementKind = 'reference' | 'estimate';

export interface TyreRecord {
  id: string;
  commercialSize: string;
  etrto: string | null;
  displayLabel: string;
  category: TyreCategory;
  subCategory?: string;
  circumferenceMm: number;
  bsdMm: number;
  widthMm: number;
  source: string;
  kind: TyreMeasurementKind;
}

export const TYRES: TyreRecord[] = tyresJson as TyreRecord[];

export const DEFAULT_TYRE_ID = 'road-700x25c';

export const TYRE_CATEGORIES: TyreCategory[] = [
  'Estrada',
  'Gravel',
  'Mountain Bike — MTB',
  'Urbana e passeio',
];

export function getTyreById(id: string): TyreRecord {
  return TYRES.find((tyre) => tyre.id === id) ?? TYRES.find((tyre) => tyre.id === DEFAULT_TYRE_ID)!;
}

export function estimateGeometricCircumferenceMm(bsdMm: number, widthMm: number): number {
  return Math.round(Math.PI * (bsdMm + 2 * widthMm));
}

export function filterTyres(query: string): TyreRecord[] {
  const normalized = query.trim().toLowerCase().replace(',', '.');
  if (!normalized) {
    return TYRES;
  }

  return TYRES.filter((tyre) => {
    const searchable = [
      tyre.displayLabel,
      tyre.commercialSize,
      tyre.etrto ?? '',
      tyre.category,
      tyre.subCategory ?? '',
      String(tyre.circumferenceMm),
    ]
      .join(' ')
      .toLowerCase()
      .replace(',', '.');
    return searchable.includes(normalized);
  });
}
