import { Band } from "@/components/band";

/** The list while it is on its way: three rows, as tall as the ones that come. */
export default function Loading() {
  return (
    <>
      <Band status="up">
        <h1 className="display text-[2.75rem]">Projects</h1>
      </Band>
      <main className="sp-wrap projects pt-10 pb-24" aria-busy="true">
        <ul>
          {[7, 10, 8].map((width) => (
            <li key={width}>
              <div className="row gap-y-1">
                <span className="sp-n">
                  <i className="wait" style={{ width: `${width}rem` }} />
                </span>
                <span className="data">
                  <i className="wait w-48" />
                </span>
                <span className="sp-state">
                  <i className="wait w-28" />
                </span>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
