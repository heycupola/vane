import { DESIGNS } from "@repo/db";

/** The design page while it is on its way: the preview's window, and the designs beside it. */
export default function Loading() {
  return (
    <main className="sp-wrap pt-10 pb-10" aria-busy="true">
      <div className="look">
        <div className="viewer">
          <div className="pv blank" />
          <div className="under" />
        </div>
        <div className="controls">
          <section>
            <h2 className="head label">
              {/* A line of its own, as tall as the name that comes. */}
              <span>
                <i className="wait w-20" />
              </span>
            </h2>
            <div className="palette">
              {Array.from({ length: DESIGNS.length + 1 }, (_, index) => (
                // oxlint-disable-next-line react/no-array-index-key
                <span key={index} className="swatch blank" />
              ))}
            </div>
          </section>
          <section className="profile">
            <h2 className="head label">Profile</h2>
          </section>
        </div>
        <div className="savebar" data-shown="false" />
      </div>
    </main>
  );
}
