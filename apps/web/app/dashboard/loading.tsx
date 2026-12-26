import { Band } from "@/components/band";

/** The wall while it is on its way: three windows, the size of the ones that come. */
export default function Loading() {
  return (
    <>
      <Band status="up">
        <h1 className="display text-[2.75rem]">Projects</h1>
      </Band>
      <main className="sp-wrap pt-10 pb-24" aria-busy="true">
        <ul className="wall">
          {[5, 9, 6].map((width) => (
            <li key={width}>
              <div className="pane blank">
                <span className="who">
                  <i className="wait" style={{ width: `${width}rem` }} />
                </span>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
