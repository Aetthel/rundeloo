import { z } from "zod";

import { BILLING_INTERVALS } from "@/lib/billing";

export const intervalSchema = z.enum(BILLING_INTERVALS);
