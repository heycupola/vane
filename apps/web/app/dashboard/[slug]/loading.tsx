import { Band } from "@/components/band";

/** A project while it is on its way: its name, and two services as tall as the ones that come. */
export default function Loading() {
  return (
    <>
      <Band status="up" inside>
        <p className="display text-[2.75rem]">
          <i className="wait w-56" />
        </p>
        <p className="data pb-1.5">
          <i className="wait w-44" />
        </p>
      </Band>
      <main className="sp-wrap pt-10 pb-16" aria-busy="true">
        <section className="services">
          <div className="head label">Services</div>
          {[7, 9].map((width) => (
            <article key={width}>
              <div className="row">
                <span className="sp-n">
                  <i className="wait" style={{ width: `${width}rem` }} />
                </span>
                <span className="ticks">
                  <i className="wait col-span-full" />
                  {/* On a phone the ninety days are two rows. */}
                  <i className="wait col-span-full sm:hidden" />
                </span>
                <span className="sp-uptime data">
                  <i className="wait w-12" />
                </span>
                <span className="sp-state">
                  <i className="wait w-28" />
                </span>
                <span className="h-9" />
              </div>
              <p className="data pb-3.5">
                <i className="wait w-40" />
              </p>
            </article>
          ))}
        </section>
      </main>
    </>
  );
}
