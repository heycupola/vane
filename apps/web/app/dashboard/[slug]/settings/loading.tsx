/** The settings while they are on their way: the first of them, as tall as it comes. */
export default function Loading() {
  return (
    <main className="sp-wrap pt-10 pb-24" aria-busy="true">
      <section className="domain">
        <h2 className="head label">Custom domain</h2>
        <div className="row">
          <p className="data flex h-10 items-center">
            <i className="wait w-56" />
          </p>
        </div>
      </section>
    </main>
  );
}
