import { useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { GtaMediaItem } from "../data/media";

interface LightboxProps {
  items: GtaMediaItem[];
  index: number | null;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

export function Lightbox({ items, index, onClose, onChangeIndex }: LightboxProps) {
  useEffect(() => {
    if (index === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && index !== null) {
        onChangeIndex((index - 1 + items.length) % items.length);
      }
      if (e.key === "ArrowRight" && index !== null) {
        onChangeIndex((index + 1) % items.length);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, items.length, onClose, onChangeIndex]);

  if (index === null || !items[index]) return null;
  const item = items[index];

  return (
    <div className="lightbox-backdrop" onClick={onClose}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          maxWidth: "96vw",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="btn"
          onClick={() => onChangeIndex((index - 1 + items.length) % items.length)}
          title="Previous"
        >
          <ChevronLeft size={18} />
        </button>

        <img src={item.src} alt={item.title} className="lightbox-img" />

        <button
          type="button"
          className="btn"
          onClick={() => onChangeIndex((index + 1) % items.length)}
          title="Next"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      <div
        style={{
          marginTop: 14,
          display: "flex",
          alignItems: "center",
          gap: 16,
          background: "#15181e",
          border: "1px solid #2b313d",
          borderRadius: 10,
          padding: "8px 14px",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="pill">{item.category}</span>
        <strong style={{ fontSize: 13 }}>{item.title}</strong>
        <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{item.caption}</span>
        <button type="button" className="icon-btn" onClick={onClose} title="Close">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
