"use client";

import { useState } from "react";

interface Props {
  value: number;
  onChange?: (v: number) => void;
  readonly?: boolean;
  size?: number;
}

export default function StarRating({ value, onChange, readonly = false, size = 22 }: Props) {
  const [hover, setHover] = useState(0);

  return (
    <div
      role={readonly ? "img" : "radiogroup"}
      aria-label={readonly ? `${value} de 5 estrellas` : "Calificación de 1 a 5 estrellas"}
      style={{ display: "flex", gap: 3 }}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = (hover || value) >= star;
        return (
          <span
            key={star}
            // Accesible: radio con foco y teclado (Enter/Espacio, flechas)
            role={readonly ? undefined : "radio"}
            aria-checked={readonly ? undefined : value === star}
            aria-label={readonly ? undefined : `${star} estrella${star > 1 ? "s" : ""}`}
            tabIndex={readonly ? undefined : (value === star || (value === 0 && star === 1) ? 0 : -1)}
            onKeyDown={(e) => {
              if (readonly) return;
              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onChange?.(star); }
              if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); onChange?.(Math.min(5, (value || 0) + 1)); }
              if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); onChange?.(Math.max(1, (value || 1) - 1)); }
            }}
            onClick={() => !readonly && onChange?.(star)}
            onMouseEnter={() => !readonly && setHover(star)}
            onMouseLeave={() => !readonly && setHover(0)}
            style={{
              fontSize: size,
              cursor: readonly ? "default" : "pointer",
              color: filled ? "#FF9F0A" : "#E0E0E0",
              transition: "color 0.1s",
              lineHeight: 1,
              userSelect: "none",
            }}
          >
            ★
          </span>
        );
      })}
      {!readonly && (
        <span style={{ fontSize: 12, color: "#888", marginLeft: 6, alignSelf: "center" }}>
          {value > 0 ? ["", "Deficiente", "Regular", "Bueno", "Muy bueno", "Excelente"][value] : "Sin calificar"}
        </span>
      )}
    </div>
  );
}
