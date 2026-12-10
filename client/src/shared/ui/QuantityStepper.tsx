interface QuantityStepperProps {
  value: number;
  onChange: (next: number) => void;
}

export function QuantityStepper({ value, onChange }: QuantityStepperProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="qty-btn"
        aria-label="Decrease quantity"
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <span className="w-6 text-center text-sm" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="qty-btn"
        aria-label="Increase quantity"
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}
