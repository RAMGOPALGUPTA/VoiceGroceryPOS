import { useVoice } from "../hooks/useVoice";
import { Mic, X } from "lucide-react";
import { api } from "../lib/api";
import { money } from "../lib/catalog";
import type { Register } from "../hooks/useRegister";

export function VoiceInput({
  products,
  setPage,
  voiceReady,
  health,
  setError,
  setCart,
}: Pick<Register, "products" | "setPage" | "voiceReady" | "health" | "setError" | "setCart">) {
  const {
    recording,
    voiceBusy,
    voiceEditable,
    setVoiceEditable,
    voiceHelp,
    setVoiceHelp,
    voiceMatchBusy,
    setVoiceMatchBusy,
    voiceResult,
    setVoiceResult,
    toggleRecording,
  } = useVoice(voiceReady, setError);
  const needsMatch = voiceMatchBusy || voiceEditable.trim() !== voiceResult?.transcript.trim();

  function addReviewed(items: { product_id: number; quantity: string }[]) {
    const catalog = new Map(products.map((product) => [product.id, product]));
    if (items.some((item) => !catalog.has(item.product_id))) {
      setVoiceHelp("Inventory changed. Match the transcript again before adding items.");
      return false;
    }
    setCart((current) => {
      const next = current.map((line) => ({ ...line }));
      for (const item of items) {
        const product = catalog.get(item.product_id);
        if (!product) continue;
        const line = next.find((line) => line.product.id === product.id);
        const quantity = Number(item.quantity);
        if (line) line.quantity = Number((line.quantity + quantity).toFixed(3));
        else next.push({ product, quantity });
      }
      return next;
    });
    return true;
  }

  return (
    <>
      {recording && (
        <div className="voice-listening-banner">
          <span className="voice-live-dot" /> Listening… Speak your items now, then press “Stop
          recording”. <small>Offline transcription starts after recording stops.</small>
        </div>
      )}
      {voiceBusy && (
        <div className="voice-listening-banner">
          <span className="voice-live-dot processing-dot" /> Converting speech to text and
          matching products…
        </div>
      )}
      <button
        className={
          "voice-button" +
          (recording ? " is-recording" : "") +
          (voiceBusy ? " is-processing" : "")
        }
        disabled={voiceBusy || health !== "Connected"}
        onClick={toggleRecording}
        title={
          recording
            ? "Click to stop recording"
            : "Click to start recording, speak, then click again to transcribe"
        }
        aria-label={recording ? "Stop voice recording" : "Start voice recording"}
      >
        <Mic size={18} />
        <span>
          {recording ? "Stop recording" : voiceBusy ? "Transcribing…" : "Voice entry"}
        </span>
        <small>
          {recording ? "LIVE" : voiceBusy ? "WAIT" : voiceReady ? "LOCAL" : "SETUP"}
        </small>
      </button>
      {voiceResult && (
        <div className="modal-backdrop">
          <section
            className="modal receipt-modal voice-review-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Review voice order"
          >
            <div className="modal-heading">
              <div>
                <div className="section-kicker">VOICE TO BILL · OPERATOR REVIEW</div>
                <h3>Review the spoken order</h3>
              </div>
              <button
                className="modal-close"
                onClick={() => {
                  setVoiceResult(null);
                  setVoiceHelp("");
                }}
                aria-label="Close voice order"
              >
                <X size={18} />
              </button>
            </div>
            <div className="voice-steps">
              <span>01 · RECORD</span>
              <span>02 · CORRECT TEXT</span>
              <span>03 · CONFIRM CART</span>
            </div>
            {voiceHelp && <div className="voice-help-text">{voiceHelp}</div>}
            <label className="voice-transcript-label" htmlFor="voice-transcript-input">
              WHAT THE SYSTEM HEARD · EDIT IF NEEDED
            </label>
            <textarea
              id="voice-transcript-input"
              className="voice-transcript-input"
              rows={3}
              value={voiceEditable}
              onChange={(event) => setVoiceEditable(event.target.value)}
              placeholder="Example: do kilo chawal, ek packet namak, teen sabun"
            />
            <button
              className="outline-action voice-match-action"
              disabled={voiceMatchBusy || !voiceEditable.trim()}
              onClick={async () => {
                setVoiceMatchBusy(true);
                try {
                  const match = await api.interpretText(voiceEditable.trim());
                  setVoiceResult(match);
                  setVoiceHelp(
                    match.items.length
                      ? "Check names and quantities below. Nothing is added until you confirm."
                      : "No match found. Check spelling, quantities or product aliases.",
                  );
                  setError("");
                } catch (e) {
                  setVoiceHelp(e instanceof Error ? e.message : "Cannot match transcript");
                } finally {
                  setVoiceMatchBusy(false);
                }
              }}
            >
              {voiceMatchBusy ? "Matching products…" : "Match transcript with inventory"}
            </button>
            <div className="voice-transcript-label">
              MATCHED PRODUCTS · {voiceResult.items.length} FOUND
            </div>
            {voiceResult.items.length ? (
              <div className="receipt-lines">
                {voiceResult.items.map((item, index) => (
                  <div key={item.product_id + "-" + index}>
                    <span>
                      <b>{item.name}</b>
                      <small>
                        {item.quantity} {item.unit} · {money(Number(item.selling_price))} per{" "}
                        {item.unit}
                      </small>
                    </span>
                    <b>{money(Number(item.selling_price) * Number(item.quantity))}</b>
                    <button
                      className="outline-action"
                      disabled={needsMatch}
                      onClick={() => {
                        if (!addReviewed([item])) return;
                        setVoiceResult((current) =>
                          current
                            ? {
                                ...current,
                                items: current.items.filter(
                                  (_, position) => position !== index,
                                ),
                              }
                            : current,
                        );
                      }}
                    >
                      Add
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="form-hint">
                No recognised product lines yet. Edit or enter a sentence above and select
                “Match transcript”.
              </p>
            )}
            {voiceResult.unmatched_text && (
              <p className="form-hint">
                Unresolved speech: {voiceResult.unmatched_text}. Confirm manually; never charge
                for uncertain products.
              </p>
            )}
            <div className="import-actions">
              <button
                className="outline-action"
                onClick={() => {
                  setVoiceResult(null);
                  setVoiceHelp("");
                }}
              >
                Close
              </button>
              <button
                className="save-product"
                disabled={needsMatch || !voiceResult.items.length}
                onClick={() => {
                  if (!addReviewed(voiceResult.items)) return;
                  setVoiceResult(null);
                  setVoiceHelp("");
                  setPage("sale");
                }}
              >
                Add all reviewed items to bill
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
