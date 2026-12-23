import { CUPOLA_URL } from "@/lib/site";

/** Who makes Vane, worded as on Cupola's other sites. */
export function Credit() {
  return (
    <p className="credit">
      © {new Date().getUTCFullYear()} Vane by <a href={CUPOLA_URL}>Cupola</a>
    </p>
  );
}
