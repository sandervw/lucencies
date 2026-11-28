/** Shown for any address no screen answers. */
export function NotFoundPage(): React.ReactElement {
  return (
    <main className="app-layout">
      <header className="navbar">
        <a className="navbar-title" href="/">
          Lucencies
        </a>
      </header>
      <section className="page">
        <h1 className="page-title">Page not found</h1>
        <p className="page-meta">Nothing lives at this address.</p>
      </section>
    </main>
  );
}
