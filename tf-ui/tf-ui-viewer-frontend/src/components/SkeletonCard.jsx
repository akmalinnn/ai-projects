const SkeletonCard = () => {
  return (
    <div
      className="rounded-lg p-4 animate-pulse"
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)",
        borderRadius: "12px",
        padding: "14px",
        cursor: "pointer",
        transition: "border-color 0.15s",
        height: "140px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <div className="flex items-center gap-3 mb-3">
        <div
          className="w-10 h-10 rounded-full"
          style={{ background: "var(--color-border)" }}
        ></div>
        <div className="flex-1">
          <div
            className="h-4 rounded w-3/4 mb-2"
            style={{ background: "var(--color-border)" }}
          ></div>
          <div
            className="h-3 rounded w-1/2"
            style={{ background: "var(--color-border)" }}
          ></div>
        </div>
      </div>
      <div className="space-y-2">
        <div
          className="h-3 rounded"
          style={{ background: "var(--color-border)" }}
        ></div>
        <div
          className="h-3 rounded w-5/6"
          style={{ background: "var(--color-border)" }}
        ></div>
      </div>
    </div>
  );
};

export default SkeletonCard;
