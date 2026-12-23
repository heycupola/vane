import { CUPOLA_URL, REPO_URL } from "@/lib/site";

export function Footer() {
  return (
    <footer className="column mt-auto flex justify-between pt-20 pb-8 text-[0.8125rem] text-soft">
      <p>
        By{" "}
        <a href={CUPOLA_URL} className="quiet">
          Cupola
        </a>
      </p>
      <a href={REPO_URL} className="quiet">
        GitHub
      </a>
    </footer>
  );
}
