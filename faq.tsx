import { Plus } from "lucide-react";
import { faqs } from "@/lib/site";
export function FAQ({ limit }: { limit?: number }) {
  return (
    <div className="faq-list">
      {faqs.slice(0, limit).map((f) => (
        <details key={f.question}>
          <summary>
            {f.question}
            <Plus size={18} />
          </summary>
          <p>{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
