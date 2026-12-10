export default function Loading() {
  return (
    <div
      className="container section"
      aria-label="Carregando conteúdo"
      role="status"
    >
      <span className="sr-only">Carregando…</span>
      <div className="skeleton skeleton-title" />
      <div className="service-grid">
        {[1, 2, 3].map((n) => (
          <div key={n} className="skeleton skeleton-card" />
        ))}
      </div>
    </div>
  );
}
