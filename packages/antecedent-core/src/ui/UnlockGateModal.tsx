export interface UnlockGateModalProps {
  open: boolean;
  unlockedFull: boolean;
  priceDisplay: string;
  onUnlockDemoToggle: (val: boolean) => void;
  onClose: () => void;
}

export function UnlockGateModal(props: UnlockGateModalProps) {
  if (!props.open) return null;

  return (
    <div class="aw-drawer-backdrop" onClick={props.onClose}>
      <div
        class="aw-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Antecedent Works Full Edition"
      >
        <div class="aw-eyebrow">ANTECEDENT WORKS · PART I FREE EDITION</div>
        <h2>Continue Upriver — Parts II &amp; III</h2>
        <p class="aw-modal-lead">
          You have reached the end of Conrad’s 1899 first <em>Blackwood’s</em> installment
          (~13,400 words). Parts II &amp; III carry the steamer past the white dawn fog,
          the arrow ambush, Kurtz’s suppressed report, and the Inner Station night.
        </p>
        <ul class="aw-modal-list">
          <li>Complete verbatim text (~38,500 words) with 9 additional Folio &amp; 3D River scenes</li>
          <li>Full darkness inversion (charcoal woodcut block &amp; Thames Estuary coda)</li>
          <li>Single purchase ({props.priceDisplay}), zero subscription, portable save file</li>
        </ul>

        <div class="aw-modal-actions">
          <button
            type="button"
            class="aw-primary-btn"
            onClick={() => {
              props.onUnlockDemoToggle(true);
              props.onClose();
            }}
          >
            {props.unlockedFull
              ? 'Full Edition Active (QA Preview)'
              : `Unlock Full Edition (${props.priceDisplay} · QA Preview Unlock)`}
          </button>
          {props.unlockedFull && (
            <button
              type="button"
              class="aw-secondary-btn"
              onClick={() => {
                props.onUnlockDemoToggle(false);
                props.onClose();
              }}
            >
              Revert to Free Part I Gate
            </button>
          )}
          <button type="button" class="aw-secondary-btn" onClick={props.onClose}>
            Return to Part I
          </button>
        </div>
        <p class="aw-modal-foot">
          Gate 4 Vertical Slice build: store checkout hook wired for itch.io / Paddle MoR;
          QA Preview Unlock lets reviewers inspect the boundary behavior immediately.
        </p>
      </div>
    </div>
  );
}
