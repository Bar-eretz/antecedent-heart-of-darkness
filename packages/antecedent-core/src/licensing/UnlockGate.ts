export interface StorefrontAdapter {
  label: string;
  priceDisplay: string;
  purchaseUrl?: string;
  onUnlockRequested?: () => Promise<boolean>;
}

export class UnlockGate {
  private unlockedFull: boolean;
  private adapter: StorefrontAdapter;

  constructor(initialUnlocked = false, adapter?: StorefrontAdapter) {
    this.unlockedFull = initialUnlocked;
    this.adapter = adapter ?? {
      label: 'Antecedent Works Full Edition (Parts I–III)',
      priceDisplay: '$4.99',
    };
  }

  isFullUnlocked(): boolean {
    return this.unlockedFull;
  }

  setUnlocked(val: boolean): void {
    this.unlockedFull = val;
  }

  canAccessPart(part: 1 | 2 | 3): boolean {
    if (part === 1) return true;
    return this.unlockedFull;
  }

  getAdapter(): StorefrontAdapter {
    return this.adapter;
  }

  async requestPurchase(): Promise<boolean> {
    if (this.adapter.onUnlockRequested) {
      const ok = await this.adapter.onUnlockRequested();
      if (ok) this.unlockedFull = true;
      return ok;
    }
    return false;
  }
}
