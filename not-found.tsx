import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function NotFound() {
  return (
    <div className="container error-state">
      <span className="not-found-symbol">☽</span>
      <h1>
        Este caminho ainda
        <br />
        não está <em>no mapa.</em>
      </h1>
      <p>A página que você procura não foi encontrada.</p>
      <Button asChild>
        <Link href="/">Voltar ao início</Link>
      </Button>
      <Button asChild variant="outline">
        <Link href="/consultas">Explorar consultas</Link>
      </Button>
    </div>
  );
}
