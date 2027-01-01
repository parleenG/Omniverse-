export type MaterialAmounts = Record<string, number>;

export function depositWorkshopMaterials<T extends MaterialAmounts>(
  inventory: T,
  currentDeposits: Partial<T>,
  required: Partial<T>
): { inventory: T; deposits: Partial<T>; submitted: Partial<T> } {
  const nextInventory = { ...inventory };
  const deposits: Partial<T> = { ...currentDeposits };
  const submitted: Partial<T> = {};
  for (const [rawKey, rawRequired] of Object.entries(required)) {
    const key = rawKey as keyof T;
    const needed = typeof rawRequired === 'number' && Number.isFinite(rawRequired) ? Math.max(0, rawRequired) : 0;
    const alreadySubmitted = typeof deposits[key] === 'number' && Number.isFinite(deposits[key]) ? Math.max(0, deposits[key]!) : 0;
    const available = typeof nextInventory[key] === 'number' && Number.isFinite(nextInventory[key]) ? Math.max(0, nextInventory[key]) : 0;
    const amount = Math.min(available, Math.max(0, needed - alreadySubmitted));
    if (amount <= 0) continue;
    nextInventory[key] = (available - amount) as T[keyof T];
    deposits[key] = (alreadySubmitted + amount) as T[keyof T];
    submitted[key] = amount as T[keyof T];
  }
  return { inventory: nextInventory, deposits, submitted };
}

export function workshopMaterialsReady<T extends MaterialAmounts>(
  deposits: Partial<T>,
  required: Partial<T>
): boolean {
  return Object.entries(required).every(([rawKey, amount]) => {
    const key = rawKey as keyof T;
    const submitted = deposits[key];
    return typeof amount === 'number' && Number.isFinite(amount) && amount >= 0
      && typeof submitted === 'number' && Number.isFinite(submitted) && submitted >= amount;
  });
}

export function canDepositWorkshopMaterials<T extends MaterialAmounts>(
  inventory: T,
  deposits: Partial<T>,
  required: Partial<T>
): boolean {
  return Object.entries(required).some(([rawKey, amount]) => {
    const key = rawKey as keyof T;
    const available = inventory[key];
    const submitted = deposits[key] ?? 0;
    return typeof amount === 'number' && amount > submitted
      && typeof available === 'number' && Number.isFinite(available) && available > 0;
  });
}

export function advanceWorkshopConstruction(remaining: number, deltaSeconds: number, duration = 14): number {
  const safeRemaining = Number.isFinite(remaining) ? Math.max(0, Math.min(duration, remaining)) : 0;
  const safeDelta = Number.isFinite(deltaSeconds) ? Math.max(0, deltaSeconds) : 0;
  return Math.max(0, safeRemaining - safeDelta);
}
