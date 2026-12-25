import { X } from "lucide-react";

import type { Register } from "../hooks/useRegister";

export function HelpDialog({
  showHelp,
  setShowHelp,
}: Pick<Register, "showHelp" | "setShowHelp">) {
  if (!showHelp) return null;
  return (
    <div className="modal-backdrop" onClick={() => setShowHelp(false)}>
      <section
        className="modal help-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Help and voice setup"
      >
        <div className="modal-heading">
          <div>
            <div className="section-kicker">QUICK START</div>
            <h3>SmartVoice counter guide</h3>
          </div>
          <button className="modal-close" onClick={() => setShowHelp(false)}>
            <X size={18} />
          </button>
        </div>
        <div className="help-grid">
          <p>
            <b>Sale:</b> search products, scan a barcode or click tiles. Press Ctrl+K to focus
            search. Confirm the customer's actual payment at checkout.
          </p>
          <p>
            <b>Inventory:</b> use Edit for prices, Adjust for signed stock movements, or Delete
            to deactivate while keeping transaction history.
          </p>
          <p>
            <b>Voice:</b> click Voice Entry, speak, then Stop Recording. Edit the transcript if
            needed, match product names and explicitly approve items before billing.
          </p>
          <p>
            <b>Offline speech setup:</b> in the backend Python environment run{" "}
            <code>pip install -r requirements-voice.txt</code>, then{" "}
            <code>python -m scripts.setup_voice_model</code>. Downloading the model needs an
            internet connection once. Normal operation stays local.
          </p>
          <p>
            <b>Profit:</b> enter the cost price for each product. The app snapshots cost when a
            sale is made. Unknown historical costs keep gross-profit totals incomplete rather
            than presenting misleading numbers.
          </p>
        </div>
        <button className="save-product" onClick={() => setShowHelp(false)}>
          Close guide
        </button>
      </section>
    </div>
  );
}
