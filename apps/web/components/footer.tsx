import { CUPOLA_URL, REPO_URL } from "@/lib/site";

export function Footer() {
  return (
    <footer className="spread mt-auto flex justify-between gap-4 pt-24 pb-8 text-[0.8125rem] text-soft">
      <p>
        Open source, by{" "}
        <a href={CUPOLA_URL} className="quiet underline decoration-line underline-offset-4">
          Cupola
        </a>
      </p>
      <a href={REPO_URL} className="quiet">
        GitHub
      </a>
    </footer>
  );
}
