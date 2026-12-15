export type Review = {
  id: string;
  author: string;
  rating: number;
  text: string;
  publishedAt: string;
  visible: boolean;
  /** pendiente (cliente, sin moderar) | aprobada | rechazada. Las del admin nacen aprobadas. */
  status?: ReviewStatus;
  source?: "admin" | "cliente";
  orderId?: string | null;
};

export type ReviewStatus = "pendiente" | "aprobada" | "rechazada";
