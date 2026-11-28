/** The landing screen; a placeholder until the landing issue. */
export function LandingPage(): React.ReactElement {
  return (
    <main className="app-layout">
      <header className="navbar">
        <h1 className="navbar-title">Lucencies</h1>
      </header>
      <section className="page">
        <h2 className="page-title">Write inside a structure</h2>
        <p className="page-meta">
          Build a reusable Template, start a Story from it, and write each leaf under a hard word limit.
        </p>
      </section>
    </main>
  );
}
