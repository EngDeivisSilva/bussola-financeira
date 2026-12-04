// Display translations only: keys always remain the provider's original category.
export const PLUGGY_CATEGORIES = [
  {
    original: "Music streaming",
    label: "Serviços de música",
    aliases: ["musica", "streaming de musica"],
  },
  {
    original: "Video streaming",
    label: "Serviços de vídeo",
    aliases: ["video", "streaming de video"],
  },
  {
    original: "Telecommunications",
    label: "Telecomunicações",
    aliases: ["telecom", "telefonia", "internet"],
  },
  { original: "Electricity", label: "Energia elétrica", aliases: ["energia", "luz"] },
  {
    original: "Gyms and fitness centers",
    label: "Academias e atividades físicas",
    aliases: ["academia", "academias", "atividades fisicas"],
  },
  { original: "Housing", label: "Moradia", aliases: ["moradia", "habitacao"] },
  { original: "Salary", label: "Salário", aliases: ["salario", "salarios"] },
  {
    original: "Credit card payment",
    label: "Pagamento de fatura do cartão",
    aliases: ["fatura", "pagamento de fatura"],
  },
  {
    original: "Transfer - Bank Slip",
    label: "Transferência por boleto",
    aliases: ["boleto", "transferencia por boleto"],
  },
  {
    original: "Food and beverages",
    label: "Alimentação e bebidas",
    aliases: ["alimentacao", "comida"],
  },
  {
    original: "Groceries",
    label: "Supermercados",
    aliases: ["alimentacao", "comida", "mercado", "supermercado"],
  },
  {
    original: "Restaurants",
    label: "Restaurantes",
    aliases: ["alimentacao", "comida", "restaurante"],
  },
  { original: "Transport", label: "Transporte", aliases: ["transporte"] },
  { original: "Health", label: "Saúde", aliases: ["saude"] },
  { original: "Leisure", label: "Lazer", aliases: ["lazer"] },
] as const;

export function normalizePluggyText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function pluggyCategoryLabel(category: string | null): string {
  if (!category) return "Categoria não informada";
  return (
    PLUGGY_CATEGORIES.find(
      (entry) => normalizePluggyText(entry.original) === normalizePluggyText(category),
    )?.label ?? `Categoria não informada (${category})`
  );
}

function containsPhrase(question: string, phrase: string): boolean {
  const normalized = normalizePluggyText(phrase);
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(question);
}

export function requestedPluggyCategories(
  question: string,
  originals: readonly string[],
): string[] {
  const q = normalizePluggyText(question);
  const matches = new Set<string>();
  for (const entry of PLUGGY_CATEGORIES) {
    if ([entry.original, entry.label, ...entry.aliases].some((alias) => containsPhrase(q, alias))) {
      matches.add(normalizePluggyText(entry.original));
    }
  }
  for (const original of originals) {
    if (containsPhrase(q, original)) matches.add(normalizePluggyText(original));
  }
  return [...matches];
}
